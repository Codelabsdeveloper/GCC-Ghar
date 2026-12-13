import { Injectable } from "@nestjs/common";
import {
  Prisma,
  type Booking,
  type BookingStatus,
  type Quotation,
} from "@prisma/client";
import {
  allowedTargets,
  assertTransition,
  bookingActorFromPermissions,
  fromMinor,
  quoteTotals,
  toMinor,
  zonedLocalToUtc,
  type BookingActor,
} from "@apniva/shared";
import { AccessService } from "../../common/access.service";
import type { Actor } from "../../common/actor";
import { AppException, money, pageMeta } from "../../common/http";
import { CodesService } from "../../common/codes.service";
import { PrismaService } from "../../prisma/prisma.service";
import { NotificationsService } from "../notifications/notifications.service";

type TransitionInput = {
  to: BookingStatus;
  note?: string;
  providerId?: string;
  scheduledDate?: string;
  scheduledTime?: string;
  report?: string;
};

const bookingInclude = {
  service: true,
  property: true,
  familyMember: true,
  customer: { include: { user: { select: { displayName: true, phone: true, email: true, timezone: true } } } },
  assignedProvider: { include: { user: { select: { displayName: true, phone: true } } } },
  assignedCoordinator: { include: { user: { select: { displayName: true, phone: true, email: true } } } },
  quotations: { include: { lines: true }, orderBy: { version: "desc" as const } },
  statusHistory: { orderBy: { createdAt: "asc" as const }, include: { actor: { select: { displayName: true } } } },
  items: true,
} satisfies Prisma.BookingInclude;

type BookingRecord = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly codes: CodesService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(actor: Actor, query: { page: number; pageSize: number; q?: string; status?: string }) {
    const where = await this.scope(actor);
    if (query.status) where.status = query.status as BookingStatus;
    if (query.q) {
      where.OR = [
        { referenceCode: { contains: query.q, mode: "insensitive" } },
        { description: { contains: query.q, mode: "insensitive" } },
      ];
    }
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        include: bookingInclude,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return { items: rows.map((row) => this.present(row, actor)), meta: pageMeta(query.page, query.pageSize, total) };
  }

  async assignable(serviceId: string) {
    const items = await this.prisma.providerProfile.findMany({
      where: {
        verificationStatus: "VERIFIED",
        deletedAt: null,
        ...(serviceId ? { services: { some: { serviceId } } } : {}),
      },
      include: { user: { select: { displayName: true, phone: true } }, areas: { include: { city: true } } },
      orderBy: { businessName: "asc" },
    });
    return {
      items: items.map((item) => ({
        id: item.id,
        businessName: item.businessName,
        name: item.user.displayName,
        phone: item.user.phone,
        cities: item.areas.map((area) => area.city.name),
      })),
    };
  }

  async get(actor: Actor, id: string) {
    const booking = await this.load(id);
    await this.access.assertBooking(actor, booking);
    return this.present(booking, actor);
  }

  async create(actor: Actor, input: {
    customerId?: string;
    serviceId: string;
    propertyId?: string | null;
    familyMemberId?: string | null;
    serviceAddress?: Prisma.InputJsonValue | null;
    description: string;
    preferredDate?: string | null;
    timeWindow?: string | null;
    priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
    scheduleType: "ONE_TIME" | "RECURRING" | "SCHEDULED" | "URGENT" | "CUSTOM";
    recurrenceRule?: Prisma.InputJsonValue | null;
    details?: Prisma.InputJsonValue;
  }) {
    const customerId = await this.access.resolveCustomerId(actor, input.customerId);
    const service = await this.prisma.service.findFirst({ where: { id: input.serviceId, isActive: true, deletedAt: null } });
    if (!service) throw new AppException("NOT_FOUND", "That service is not available.", 404);
    if (input.propertyId) {
      const property = await this.prisma.property.findFirst({ where: { id: input.propertyId, customerId, deletedAt: null } });
      if (!property) throw new AppException("NOT_FOUND", "Choose one of your properties.", 404);
    }
    if (input.familyMemberId) {
      const member = await this.prisma.familyMember.findFirst({ where: { id: input.familyMemberId, customerId, deletedAt: null } });
      if (!member) throw new AppException("NOT_FOUND", "Choose a family member on this account.", 404);
    }
    const assignment = await this.prisma.customerAssignment.findFirst({
      where: { customerId, isActive: true },
      include: { relationshipManager: true },
    });
    const booking = await this.prisma.$transaction(async (tx) => {
      const referenceCode = await this.codes.next(tx, "booking", "APN");
      const created = await tx.booking.create({
        data: {
          referenceCode,
          customerId,
          serviceId: service.id,
          propertyId: input.propertyId || null,
          familyMemberId: input.familyMemberId || null,
          serviceAddress: input.serviceAddress || undefined,
          description: input.description,
          preferredDate: input.preferredDate ? new Date(`${input.preferredDate}T00:00:00.000Z`) : null,
          timeWindow: input.timeWindow || null,
          priority: input.priority === "URGENT" || input.scheduleType === "URGENT" ? "URGENT" : input.priority,
          scheduleType: input.scheduleType === "ONE_TIME" && input.priority === "URGENT" ? "URGENT" : input.scheduleType,
          recurrenceRule: input.recurrenceRule || undefined,
          details: input.details,
          currency: service.currency,
          status: "SUBMITTED",
          assignedCoordinatorId: assignment?.relationshipManagerId || null,
          createdById: actor.userId,
          items: {
            create: {
              serviceId: service.id,
              description: service.name,
              quantity: 1,
              unitPrice: service.basePrice || 0,
            },
          },
          statusHistory: { create: { toStatus: "SUBMITTED", actorId: actor.userId, note: "Request submitted." } },
        },
        include: bookingInclude,
      });
      if (service.pricingType === "FIXED" && service.basePrice) {
        await this.writeQuotation(tx, created, actor, {
          notes: "Standard price for this service. Provider charges shown here are separate from any subscription.",
          validDays: 7,
          lines: [{ description: service.name, quantity: 1, unitPrice: service.basePrice.toFixed(2) }],
        }, "system");
        return tx.booking.findUniqueOrThrow({ where: { id: created.id }, include: bookingInclude });
      }
      return created;
    });
    await this.notifications.notify({
      userId: booking.customer.userId,
      event: "BOOKING_CREATED",
      title: "Request received",
      vars: { reference: booking.referenceCode, service: service.name },
    });
    if (assignment) {
      await this.notifications.notify({
        userId: assignment.relationshipManager.userId,
        event: "BOOKING_CREATED",
        title: "New request",
        vars: { reference: booking.referenceCode, service: service.name, name: booking.customer.fullName },
      });
    }
    return this.present(booking, actor);
  }

  async quote(actor: Actor, bookingId: string, input: { notes?: string; validDays: number; lines: { description: string; quantity: number; unitPrice: string }[] }) {
    const booking = await this.load(bookingId);
    await this.access.assertBooking(actor, booking);
    if (!actor.permissions.includes("quotations.manage")) throw new AppException("FORBIDDEN", "You cannot prepare quotations.", 403);
    const updated = await this.prisma.$transaction(async (tx) => {
      await this.writeQuotation(tx, booking, actor, input, bookingActorFromPermissions(actor.permissions));
      return tx.booking.findUniqueOrThrow({ where: { id: booking.id }, include: bookingInclude });
    });
    await this.notifications.notify({
      userId: updated.customer.userId,
      event: "QUOTATION_READY",
      title: "Quotation ready",
      vars: { reference: updated.referenceCode, amount: `${updated.currency} ${updated.quotations[0]?.total.toFixed(2) ?? ""}` },
    });
    return this.present(updated, actor);
  }

  async transition(actor: Actor, bookingId: string, input: TransitionInput) {
    const booking = await this.load(bookingId);
    await this.access.assertBooking(actor, booking);
    const kind = bookingActorFromPermissions(actor.permissions);
    const updated = await this.prisma.$transaction((tx) => this.applyTransition(tx, booking, actor, kind, input));
    await this.afterTransition(booking, updated, actor);
    return this.present(updated, actor);
  }

  async review(actor: Actor, bookingId: string, input: { rating: number; comment?: string }) {
    const booking = await this.load(bookingId);
    if (booking.customerId !== actor.customerId) throw new AppException("FORBIDDEN", "Only the customer can review this request.", 403);
    if (booking.status !== "COMPLETED" || !booking.assignedProviderId) {
      throw new AppException("INVALID_STATE", "Reviews are available after a completed visit with a provider.", 409);
    }
    const review = await this.prisma.review.create({
      data: {
        bookingId: booking.id,
        customerId: booking.customerId,
        providerId: booking.assignedProviderId,
        rating: input.rating,
        comment: input.comment,
      },
    });
    const stats = await this.prisma.review.aggregate({
      where: { providerId: booking.assignedProviderId },
      _avg: { rating: true },
      _count: true,
    });
    await this.prisma.providerProfile.update({
      where: { id: booking.assignedProviderId },
      data: { ratingAvg: stats._avg.rating || 0, ratingCount: stats._count },
    });
    return review;
  }

  private async applyTransition(
    tx: Prisma.TransactionClient,
    booking: BookingRecord,
    actor: Actor,
    kind: BookingActor,
    input: TransitionInput,
  ) {
    try {
      assertTransition(booking.status, input.to, kind);
    } catch (error) {
      throw new AppException("INVALID_STATE", error instanceof Error ? error.message : "That status change is not allowed.", 409);
    }
    if (kind === "provider") {
      if (booking.assignedProviderId !== actor.providerId) {
        throw new AppException("FORBIDDEN", "This request is not assigned to you.", 403);
      }
      if (!actor.providerVerified) {
        throw new AppException("FORBIDDEN", "Your profile has to be verified before you can update an assignment.", 403);
      }
    }
    const data: Prisma.BookingUpdateInput = { status: input.to };
    if (input.to === "PROVIDER_ASSIGNED") {
      const providerId = input.providerId || booking.assignedProviderId;
      if (!providerId) throw new AppException("VALIDATION_ERROR", "Choose a provider before assigning the request.", 422);
      const provider = await tx.providerProfile.findFirst({
        where: { id: providerId, deletedAt: null, verificationStatus: "VERIFIED", services: { some: { serviceId: booking.serviceId } } },
      });
      if (!provider) throw new AppException("VALIDATION_ERROR", "Choose a verified provider who offers this service.", 422);
      data.assignedProvider = { connect: { id: provider.id } };
      data.providerRejectedAt = null;
      data.rejectionReason = null;
    }
    if (input.to === "APPROVED" && booking.status === "PROVIDER_ASSIGNED") {
      if (kind === "provider" && booking.assignedProviderId !== actor.providerId) {
        throw new AppException("FORBIDDEN", "This request is assigned to someone else.", 403);
      }
      if (!input.note) throw new AppException("VALIDATION_ERROR", "Add the reason for stepping back.", 422);
      data.assignedProvider = { disconnect: true };
      data.providerRejectedAt = new Date();
      data.rejectionReason = input.note;
    }
    if (input.to === "SCHEDULED") {
      if (!input.scheduledDate || !input.scheduledTime) {
        throw new AppException("VALIDATION_ERROR", "Choose the date and time.", 422);
      }
      const zone = booking.property ? "Asia/Kolkata" : booking.customer.user.timezone || "Asia/Kolkata";
      data.scheduledFor = zonedLocalToUtc(input.scheduledDate, input.scheduledTime, zone);
      if (kind === "provider") data.providerAcceptedAt = new Date();
    }
    if (input.to === "AWAITING_CUSTOMER_CONFIRMATION") {
      if (!input.report || input.report.trim().length < 10) {
        throw new AppException("VALIDATION_ERROR", "Add a completion report of at least a sentence.", 422);
      }
      data.completionReport = input.report.trim();
    }
    if (input.to === "APPROVED" && booking.status === "AWAITING_CUSTOMER_APPROVAL") {
      const quotation = booking.quotations.find((item) => item.status === "SENT");
      if (!quotation) throw new AppException("INVALID_STATE", "There is no quotation waiting for approval.", 409);
      await this.acceptQuotation(tx, booking, quotation, actor);
    }
    if (input.to === "QUOTATION_PENDING" && booking.status === "AWAITING_CUSTOMER_APPROVAL") {
      const quotation = booking.quotations.find((item) => item.status === "SENT");
      if (quotation) {
        await tx.quotation.update({
          where: { id: quotation.id },
          data: { status: "REJECTED", decidedAt: new Date(), decisionNote: input.note },
        });
      }
    }
    if (input.to === "CANCELLED") {
      data.cancelledAt = new Date();
      data.cancelReason = input.note || null;
    }
    if (input.to === "COMPLETED") {
      data.customerConfirmedAt = new Date();
      await this.finishBooking(tx, booking);
    }
    await tx.booking.update({ where: { id: booking.id }, data });
    await tx.bookingStatusHistory.create({
      data: { bookingId: booking.id, fromStatus: booking.status, toStatus: input.to, actorId: actor.userId, note: input.note },
    });
    return tx.booking.findUniqueOrThrow({ where: { id: booking.id }, include: bookingInclude });
  }

  private async writeQuotation(
    tx: Prisma.TransactionClient,
    booking: Booking,
    actor: Actor,
    input: { notes?: string; validDays: number; lines: { description: string; quantity: number; unitPrice: string }[] },
    actorKind: BookingActor,
  ) {
    const allowed: BookingStatus[] = ["SUBMITTED", "UNDER_REVIEW", "QUOTATION_PENDING", "AWAITING_CUSTOMER_APPROVAL"];
    if (!allowed.includes(booking.status) && actorKind !== "system") {
      throw new AppException("INVALID_STATE", "A quotation cannot be sent from the current status.", 409);
    }
    const version = (await tx.quotation.count({ where: { bookingId: booking.id } })) + 1;
    await tx.quotation.updateMany({ where: { bookingId: booking.id, status: "SENT" }, data: { status: "SUPERSEDED" } });
    const taxRate = await this.taxRate(tx);
    const totals = quoteTotals(input.lines, taxRate);
    const validUntil = new Date(Date.now() + input.validDays * 86400000);
    await tx.quotation.create({
      data: {
        bookingId: booking.id,
        version,
        status: "SENT",
        currency: booking.currency,
        subtotal: totals.subtotal,
        taxAmount: totals.tax,
        total: totals.total,
        taxRate,
        notes: input.notes,
        validUntil,
        sentAt: new Date(),
        createdById: actor.userId,
        lines: { create: input.lines.map((line) => ({ description: line.description, quantity: line.quantity, unitPrice: line.unitPrice })) },
      },
    });
    if (booking.status !== "AWAITING_CUSTOMER_APPROVAL") {
      const next = booking.status === "SUBMITTED" || booking.status === "UNDER_REVIEW" || booking.status === "QUOTATION_PENDING";
      if (next) {
        assertTransition(booking.status, "AWAITING_CUSTOMER_APPROVAL", actorKind === "customer" || actorKind === "provider" ? "system" : actorKind);
        await tx.booking.update({ where: { id: booking.id }, data: { status: "AWAITING_CUSTOMER_APPROVAL" } });
        await tx.bookingStatusHistory.create({
          data: {
            bookingId: booking.id,
            fromStatus: booking.status,
            toStatus: "AWAITING_CUSTOMER_APPROVAL",
            actorId: actor.userId,
            note: "Quotation sent for approval.",
          },
        });
      }
    }
  }

  private async acceptQuotation(tx: Prisma.TransactionClient, booking: BookingRecord, quotation: Quotation, actor: Actor) {
    await tx.quotation.update({ where: { id: quotation.id }, data: { status: "APPROVED", decidedAt: new Date() } });
    const number = await this.codes.next(tx, "invoice", "INV");
    const invoice = await tx.invoice.create({
      data: {
        number,
        customerId: booking.customerId,
        bookingId: booking.id,
        quotationId: quotation.id,
        currency: quotation.currency,
        subtotal: quotation.subtotal,
        taxAmount: quotation.taxAmount,
        total: quotation.total,
        status: "ISSUED",
        dueAt: new Date(Date.now() + 7 * 86400000),
        lineItems: quotation.notes ? [{ description: quotation.notes, total: quotation.total.toFixed(2) }] : [],
      },
    });
    await tx.payment.create({
      data: {
        customerId: booking.customerId,
        bookingId: booking.id,
        invoiceId: invoice.id,
        amount: quotation.total,
        currency: quotation.currency,
        purpose: "SERVICE",
        status: "PENDING",
        provider: "MANUAL",
      },
    });
  }

  private async finishBooking(tx: Prisma.TransactionClient, booking: BookingRecord) {
    if (booking.assignedProviderId) {
      const provider = await tx.providerProfile.findUnique({ where: { id: booking.assignedProviderId } });
      const gross = booking.quotations.find((item) => item.status === "APPROVED")?.total;
      if (provider && gross) {
        const grossMinor = toMinor(gross.toFixed(2));
        const commissionMinor = Math.round((grossMinor * Number(provider.commissionRate)) / 100);
        await tx.providerEarning.upsert({
          where: { bookingId: booking.id },
          update: {},
          create: {
            providerId: provider.id,
            bookingId: booking.id,
            grossAmount: fromMinor(grossMinor),
            commissionRate: provider.commissionRate,
            commissionAmount: fromMinor(commissionMinor),
            netAmount: fromMinor(grossMinor - commissionMinor),
            currency: booking.currency,
          },
        });
      }
    }
    const rule = booking.recurrenceRule as { frequency?: "WEEKLY" | "MONTHLY"; interval?: number; until?: string } | null;
    if (booking.scheduleType === "RECURRING" && rule?.frequency) {
      const base = booking.scheduledFor || booking.preferredDate || new Date();
      const next = new Date(base);
      if (rule.frequency === "WEEKLY") next.setUTCDate(next.getUTCDate() + 7 * (rule.interval || 1));
      else next.setUTCMonth(next.getUTCMonth() + (rule.interval || 1));
      if (!rule.until || next.toISOString().slice(0, 10) <= rule.until) {
        const referenceCode = await this.codes.next(tx, "booking", "APN");
        await tx.booking.create({
          data: {
            referenceCode,
            customerId: booking.customerId,
            serviceId: booking.serviceId,
            propertyId: booking.propertyId,
            familyMemberId: booking.familyMemberId,
            serviceAddress: booking.serviceAddress || undefined,
            description: booking.description,
            preferredDate: next,
            timeWindow: booking.timeWindow,
            priority: booking.priority,
            scheduleType: "RECURRING",
            recurrenceRule: booking.recurrenceRule || undefined,
            status: booking.assignedProviderId ? "SCHEDULED" : "APPROVED",
            assignedProviderId: booking.assignedProviderId,
            assignedCoordinatorId: booking.assignedCoordinatorId,
            currency: booking.currency,
            scheduledFor: next,
            createdById: booking.createdById,
            items: { create: booking.items.map((item) => ({ serviceId: item.serviceId, description: item.description, quantity: item.quantity, unitPrice: item.unitPrice })) },
            statusHistory: { create: { toStatus: booking.assignedProviderId ? "SCHEDULED" : "APPROVED", note: `Next visit from ${booking.referenceCode}.` } },
          },
        });
      }
    }
  }

  private async afterTransition(before: BookingRecord, after: BookingRecord, actor: Actor) {
    const vars = { reference: after.referenceCode, service: after.service.name, name: after.customer.fullName };
    if (after.status === "PROVIDER_ASSIGNED" && after.assignedProvider) {
      await this.notifications.notify({
        userId: after.assignedProvider.userId,
        event: "PROVIDER_ASSIGNED",
        title: "New assignment",
        vars,
      });
      await this.notifications.notify({ userId: after.customer.userId, event: "PROVIDER_ASSIGNED", title: "Provider assigned", vars: { ...vars, provider: after.assignedProvider.user.displayName } });
    }
    if (after.status === "SCHEDULED") {
      await this.notifications.notify({
        userId: after.customer.userId,
        event: "SERVICE_SCHEDULED",
        title: "Service scheduled",
        vars: { ...vars, when: after.scheduledFor?.toISOString() || "" },
      });
    }
    if (after.status === "IN_PROGRESS") {
      await this.notifications.notify({
        userId: after.customer.userId,
        event: "PROVIDER_CHECKED_IN",
        title: "Work has started",
        vars: { ...vars, provider: after.assignedProvider?.user.displayName || "Your provider" },
      });
    }
    if (after.status === "AWAITING_CUSTOMER_CONFIRMATION") {
      await this.notifications.notify({ userId: after.customer.userId, event: "COMPLETION_READY", title: "Please confirm the work", vars });
    }
    if (after.status === "COMPLETED") {
      await this.notifications.notify({ userId: after.customer.userId, event: "BOOKING_COMPLETED", title: "Request completed", vars });
    }
    if (after.status === "APPROVED" && before.status === "AWAITING_CUSTOMER_APPROVAL") {
      await this.notifications.notify({ userId: after.customer.userId, event: "PAYMENT_PENDING", title: "Payment due", vars: { ...vars, amount: after.quotations[0] ? `${after.currency} ${after.quotations[0].total.toFixed(2)}` : "" } });
    }
    void actor;
  }

  private async taxRate(tx: Prisma.TransactionClient) {
    const setting = await tx.systemSetting.findUnique({ where: { key: "tax.applyByDefault" } });
    const enabled = !(setting && typeof setting.value === "object" && setting.value && "enabled" in setting.value && setting.value.enabled === false);
    if (!enabled) return "0.00";
    const tax = await tx.taxRate.findFirst({ where: { countryCode: "IN", isActive: true } });
    return tax ? tax.rate.toFixed(2) : "0.00";
  }

  private async scope(actor: Actor): Promise<Prisma.BookingWhereInput> {
    if (actor.permissions.includes("bookings.read.all")) return { deletedAt: null };
    if (actor.customerId) return { deletedAt: null, customerId: actor.customerId };
    if (actor.providerId) return { deletedAt: null, assignedProviderId: actor.providerId };
    if (actor.relationshipManagerId) {
      const assignments = await this.prisma.customerAssignment.findMany({
        where: { relationshipManagerId: actor.relationshipManagerId, isActive: true },
        select: { customerId: true },
      });
      return { deletedAt: null, customerId: { in: assignments.map((item) => item.customerId) } };
    }
    return { id: "__none__" };
  }

  private async load(id: string) {
    const booking = await this.prisma.booking.findFirst({ where: { id, deletedAt: null }, include: bookingInclude });
    if (!booking) throw new AppException("NOT_FOUND", "That request was not found.", 404);
    return booking;
  }

  private present(booking: BookingRecord, actor: Actor) {
    const kind = bookingActorFromPermissions(actor.permissions);
    const quotation = booking.quotations[0];
    const providerView = kind === "provider";
    return {
      id: booking.id,
      referenceCode: booking.referenceCode,
      status: booking.status,
      priority: booking.priority,
      scheduleType: booking.scheduleType,
      description: booking.description,
      preferredDate: booking.preferredDate,
      timeWindow: booking.timeWindow,
      scheduledFor: booking.scheduledFor,
      currency: booking.currency,
      completionReport: booking.completionReport,
      rejectionReason: booking.rejectionReason,
      service: { id: booking.service.id, code: booking.service.code, name: booking.service.name },
      property: booking.property
        ? {
            id: booking.property.id,
            name: booking.property.name,
            line1: booking.property.line1,
            city: booking.property.city,
            state: booking.property.state,
            accessInstructions: booking.property.accessInstructions,
          }
        : null,
      serviceAddress: booking.serviceAddress,
      familyMember: booking.familyMember ? { id: booking.familyMember.id, fullName: booking.familyMember.fullName, relationship: booking.familyMember.relationship } : null,
      customer: providerView
        ? { fullName: booking.customer.fullName, phone: booking.customer.user.phone }
        : { id: booking.customer.id, fullName: booking.customer.fullName, phone: booking.customer.user.phone, email: booking.customer.user.email },
      provider: booking.assignedProvider
        ? { id: booking.assignedProvider.id, displayName: booking.assignedProvider.user.displayName, phone: providerView ? undefined : booking.assignedProvider.user.phone }
        : null,
      coordinator: booking.assignedCoordinator
        ? { id: booking.assignedCoordinator.id, displayName: booking.assignedCoordinator.user.displayName, phone: booking.assignedCoordinator.user.phone, email: booking.assignedCoordinator.user.email }
        : null,
      quotation: quotation
        ? {
            id: quotation.id,
            status: quotation.status,
            version: quotation.version,
            subtotal: money(quotation.subtotal),
            tax: money(quotation.taxAmount),
            total: money(quotation.total),
            taxRate: money(quotation.taxRate),
            currency: quotation.currency,
            validUntil: quotation.validUntil,
            notes: quotation.notes,
            lines: quotation.lines.map((line) => ({ description: line.description, quantity: line.quantity, unitPrice: money(line.unitPrice) })),
          }
        : null,
      history: booking.statusHistory.map((item) => ({
        from: item.fromStatus,
        to: item.toStatus,
        note: item.note,
        at: item.createdAt,
        actor: item.actor?.displayName || "System",
      })),
      allowedActions: allowedTargets(booking.status, kind),
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
    };
  }
}
