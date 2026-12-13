import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { EMERGENCY_DISCLAIMER, zonedLocalToUtc } from "@apniva/shared";
import { AccessService } from "../../common/access.service";
import type { Actor } from "../../common/actor";
import { AppException, pageMeta } from "../../common/http";
import { CodesService } from "../../common/codes.service";
import { PrismaService } from "../../prisma/prisma.service";
import { NotificationsService } from "../notifications/notifications.service";

@Injectable()
export class CareService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly codes: CodesService,
    private readonly notifications: NotificationsService,
  ) {}

  disclaimer() {
    return { disclaimer: EMERGENCY_DISCLAIMER };
  }

  async listVisits(actor: Actor, query: { page: number; pageSize: number }) {
    const where = await this.visitScope(actor);
    const [total, items] = await this.prisma.$transaction([
      this.prisma.visit.count({ where }),
      this.prisma.visit.findMany({
        where,
        include: { familyMember: true, property: true, checklist: { orderBy: { sortOrder: "asc" } }, reports: { orderBy: { createdAt: "desc" }, take: 1 }, assignee: { select: { displayName: true } } },
        orderBy: { scheduledStart: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return { items, meta: pageMeta(query.page, query.pageSize, total) };
  }

  async createVisit(actor: Actor, input: {
    customerId: string;
    familyMemberId?: string | null;
    propertyId?: string | null;
    bookingId?: string | null;
    assigneeId: string;
    date: string;
    time: string;
    checklist: string[];
    countsAgainstPlan: boolean;
  }) {
    await this.access.assertCustomer(actor, input.customerId);
    if (!actor.permissions.includes("visits.manage.assigned") && !actor.permissions.includes("visits.manage.all")) {
      throw new AppException("FORBIDDEN", "You cannot schedule visits.", 403);
    }
    const customer = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: input.customerId }, include: { user: true } });
    const start = zonedLocalToUtc(input.date, input.time, customer.user.timezone || "Asia/Kolkata");
    const subscription = await this.prisma.subscription.findFirst({
      where: { customerId: input.customerId, status: "ACTIVE" },
      include: { plan: true },
    });
    const overLimit = Boolean(input.countsAgainstPlan && subscription?.plan.visitLimit != null && subscription.visitsUsed >= subscription.plan.visitLimit);
    const visit = await this.prisma.visit.create({
      data: {
        customerId: input.customerId,
        familyMemberId: input.familyMemberId || null,
        propertyId: input.propertyId || null,
        bookingId: input.bookingId || null,
        assigneeId: input.assigneeId,
        scheduledStart: start,
        countsAgainstPlan: input.countsAgainstPlan,
        billable: overLimit,
        checklist: { create: input.checklist.map((label, index) => ({ label, sortOrder: index })) },
      },
      include: { checklist: true },
    });
    await this.notifications.notify({ userId: customer.userId, event: "VISIT_SCHEDULED", title: "Visit scheduled", vars: { when: start.toISOString(), name: customer.fullName } });
    return visit;
  }

  async checkIn(actor: Actor, id: string, input: { gpsConsent: boolean; latitude?: number | null; longitude?: number | null }) {
    const visit = await this.mustVisit(actor, id);
    if ((input.latitude != null || input.longitude != null) && !input.gpsConsent) {
      throw new AppException("CONSENT_REQUIRED", "Location is stored only when the person consents.", 422);
    }
    return this.prisma.visit.update({
      where: { id: visit.id },
      data: {
        status: "CHECKED_IN",
        checkInAt: new Date(),
        gpsConsent: input.gpsConsent,
        checkInLat: input.gpsConsent ? input.latitude : null,
        checkInLng: input.gpsConsent ? input.longitude : null,
      },
    });
  }

  async checkOut(actor: Actor, id: string) {
    const visit = await this.mustVisit(actor, id);
    return this.prisma.visit.update({ where: { id: visit.id }, data: { status: "CHECKED_OUT", checkOutAt: new Date() } });
  }

  async report(actor: Actor, id: string, input: { observations: string; customerSummary: string; followUpActions?: string; checklist: { id: string; checked: boolean; note?: string }[] }) {
    const visit = await this.mustVisit(actor, id);
    const saved = await this.prisma.$transaction(async (tx) => {
      for (const item of input.checklist) {
        await tx.visitChecklistItem.updateMany({ where: { id: item.id, visitId: visit.id }, data: { isChecked: item.checked, note: item.note } });
      }
      const report = await tx.visitReport.create({
        data: { visitId: visit.id, authorId: actor.userId, observations: input.observations, customerSummary: input.customerSummary, followUpActions: input.followUpActions },
      });
      await tx.visit.update({ where: { id: visit.id }, data: { status: "COMPLETED", checkOutAt: visit.checkOutAt || new Date() } });
      if (visit.countsAgainstPlan && !visit.billable) {
        await tx.subscription.updateMany({ where: { customerId: visit.customerId, status: "ACTIVE" }, data: { visitsUsed: { increment: 1 } } });
      }
      return report;
    });
    const customer = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: visit.customerId } });
    await this.notifications.notify({ userId: customer.userId, event: "VISIT_COMPLETED", title: "Visit report ready", vars: { name: customer.fullName } });
    return saved;
  }

  async listEmergencies(actor: Actor) {
    const where: Prisma.EmergencyRequestWhereInput = {};
    if (actor.customerId && !actor.permissions.includes("emergencies.manage")) where.customerId = actor.customerId;
    else if (actor.relationshipManagerId && !actor.permissions.includes("customers.read.all")) {
      const assignments = await this.prisma.customerAssignment.findMany({ where: { relationshipManagerId: actor.relationshipManagerId, isActive: true } });
      where.customerId = { in: assignments.map((item) => item.customerId) };
    }
    const items = await this.prisma.emergencyRequest.findMany({ where, include: { events: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "desc" }, take: 50 });
    return { items, disclaimer: EMERGENCY_DISCLAIMER };
  }

  async createEmergency(actor: Actor, input: {
    customerId?: string;
    category: "MEDICAL" | "HOME_SECURITY" | "PROPERTY" | "ELECTRICAL_PLUMBING" | "PARENT_ASSISTANCE" | "OTHER";
    description: string;
    propertyId?: string | null;
    familyMemberId?: string | null;
    location?: Prisma.InputJsonValue | null;
    disclaimerAcknowledged: true;
  }) {
    const customerId = await this.access.resolveCustomerId(actor, input.customerId);
    const service = await this.prisma.service.findUnique({ where: { code: "emergency.response" } });
    const customer = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: customerId } });
    const assignment = await this.prisma.customerAssignment.findFirst({ where: { customerId, isActive: true }, include: { relationshipManager: true } });
    const created = await this.prisma.$transaction(async (tx) => {
      const referenceCode = await this.codes.next(tx, "emergency", "EMR");
      let bookingId: string | undefined;
      if (service) {
        const bookingRef = await this.codes.next(tx, "booking", "APN");
        const booking = await tx.booking.create({
          data: {
            referenceCode: bookingRef,
            customerId,
            serviceId: service.id,
            propertyId: input.propertyId || null,
            familyMemberId: input.familyMemberId || null,
            serviceAddress: input.location || undefined,
            description: input.description,
            priority: "URGENT",
            scheduleType: "URGENT",
            status: "SUBMITTED",
            assignedCoordinatorId: assignment?.relationshipManagerId,
            createdById: actor.userId,
            statusHistory: { create: { toStatus: "SUBMITTED", actorId: actor.userId, note: "Opened from an emergency." } },
          },
        });
        bookingId = booking.id;
      }
      return tx.emergencyRequest.create({
        data: {
          referenceCode,
          customerId,
          raisedById: actor.userId,
          category: input.category,
          description: input.description,
          location: input.location || undefined,
          propertyId: input.propertyId || null,
          familyMemberId: input.familyMemberId || null,
          bookingId,
          disclaimerAcknowledged: true,
          events: { create: { actorId: actor.userId, type: "OPENED", note: input.description } },
        },
        include: { events: true },
      });
    });
    await this.notifications.notify({
      userId: customer.userId,
      event: "EMERGENCY_RAISED",
      title: "Emergency opened",
      vars: { reference: created.referenceCode, category: created.category },
    });
    if (assignment) {
      await this.notifications.notify({
        userId: assignment.relationshipManager.userId,
        event: "EMERGENCY_RAISED",
        title: "Emergency opened",
        vars: { reference: created.referenceCode, category: created.category, name: customer.fullName },
      });
    }
    const operators = await this.prisma.user.findMany({
      where: { deletedAt: null, status: "ACTIVE", roles: { some: { role: { permissions: { some: { permission: { code: "emergencies.manage" } } } } } } },
      select: { id: true },
    });
    for (const operator of operators) {
      if (operator.id !== customer.userId && operator.id !== assignment?.relationshipManager.userId) {
        await this.notifications.notify({ userId: operator.id, event: "EMERGENCY_RAISED", title: "Emergency opened", vars: { reference: created.referenceCode, category: created.category } });
      }
    }
    return created;
  }

  async updateEmergency(actor: Actor, id: string, input: { status: "ACKNOWLEDGED" | "ASSIGNED" | "IN_PROGRESS" | "RESOLVED" | "CLOSED"; note: string; assigneeId?: string }) {
    if (!actor.permissions.includes("emergencies.manage")) throw new AppException("FORBIDDEN", "You cannot update emergencies.", 403);
    const current = await this.prisma.emergencyRequest.findUnique({ where: { id } });
    if (!current) throw new AppException("NOT_FOUND", "That emergency was not found.", 404);
    if (actor.relationshipManagerId && !actor.permissions.includes("customers.read.all")) await this.access.assertCustomer(actor, current.customerId);
    const updated = await this.prisma.emergencyRequest.update({
      where: { id },
      data: {
        status: input.status,
        assignedToId: input.assigneeId || (input.status === "ASSIGNED" ? actor.userId : undefined),
        resolvedAt: input.status === "RESOLVED" || input.status === "CLOSED" ? new Date() : undefined,
        resolutionReport: input.status === "RESOLVED" || input.status === "CLOSED" ? input.note : undefined,
        events: { create: { actorId: actor.userId, type: input.status, note: input.note } },
      },
    });
    const customer = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: current.customerId } });
    await this.notifications.notify({
      userId: customer.userId,
      event: "EMERGENCY_UPDATED",
      title: "Emergency update",
      vars: { reference: current.referenceCode, status: input.status },
    });
    return updated;
  }

  async createOffice(actor: Actor, input: Record<string, unknown>) {
    const customerId = await this.access.resolveCustomerId(actor, input.customerId as string | undefined);
    const service = await this.prisma.service.findUnique({ where: { code: "office.setup" } });
    if (!service) throw new AppException("CONFIG_MISSING", "The office setup service is not in the catalogue.", 503);
    return this.prisma.$transaction(async (tx) => {
      const referenceCode = await this.codes.next(tx, "booking", "APN");
      const booking = await tx.booking.create({
        data: {
          referenceCode,
          customerId,
          serviceId: service.id,
          description: `Office in ${input.locality}, ${input.city}. ${input.notes || ""}`.trim(),
          details: input as Prisma.InputJsonValue,
          scheduleType: "CUSTOM",
          status: "SUBMITTED",
          currency: String(input.currency || "INR"),
          createdById: actor.userId,
          statusHistory: { create: { toStatus: "SUBMITTED", actorId: actor.userId, note: "Office setup request." } },
        },
      });
      return tx.officeRequest.create({
        data: {
          customerId,
          bookingId: booking.id,
          city: String(input.city),
          locality: String(input.locality),
          sizeSqft: (input.sizeSqft as number | null) ?? null,
          employeeCount: (input.employeeCount as number | null) ?? null,
          monthlyBudget: (input.monthlyBudget as string | null) || null,
          currency: String(input.currency || "INR"),
          facilities: (input.facilities || []) as Prisma.InputJsonValue,
          internetRequirements: (input.internetRequirements as string | null) || null,
          furnitureRequirements: (input.furnitureRequirements as string | null) || null,
          itRequirements: (input.itRequirements as string | null) || null,
          interiorRequirements: (input.interiorRequirements as string | null) || null,
          expectedSetupDate: input.expectedSetupDate ? new Date(String(input.expectedSetupDate)) : null,
          notes: (input.notes as string | null) || null,
        },
      });
    });
  }

  async listOffice(actor: Actor) {
    const customerId = actor.permissions.includes("office.manage.all") ? undefined : await this.customerFilter(actor);
    return { items: await this.prisma.officeRequest.findMany({ where: customerId ? { customerId: { in: customerId } } : {}, orderBy: { createdAt: "desc" } }) };
  }

  async createCare(actor: Actor, input: Record<string, unknown>) {
    const customerId = await this.access.resolveCustomerId(actor, input.customerId as string | undefined);
    const service = await this.prisma.service.findUnique({ where: { code: "health.doctor" } });
    return this.prisma.$transaction(async (tx) => {
      let bookingId: string | undefined;
      if (service) {
        const referenceCode = await this.codes.next(tx, "booking", "APN");
        const booking = await tx.booking.create({
          data: {
            referenceCode,
            customerId,
            serviceId: service.id,
            familyMemberId: (input.familyMemberId as string | null) || null,
            description: String(input.description),
            scheduleType: "CUSTOM",
            status: "SUBMITTED",
            createdById: actor.userId,
            statusHistory: { create: { toStatus: "SUBMITTED", actorId: actor.userId, note: "Healthcare coordination. Clinical care is delivered by licensed professionals." } },
          },
        });
        bookingId = booking.id;
      }
      return tx.careCoordination.create({
        data: {
          customerId,
          familyMemberId: (input.familyMemberId as string | null) || null,
          bookingId,
          type: input.type as never,
          description: String(input.description),
          preferredProviderName: (input.preferredProviderName as string | null) || null,
          scheduledAt: input.date ? zonedLocalToUtc(String(input.date), String(input.time || "09:00"), "Asia/Kolkata") : null,
          location: (input.location as string | null) || null,
        },
      });
    });
  }

  async listCare(actor: Actor) {
    const customerId = actor.permissions.includes("care.manage.all") ? undefined : await this.customerFilter(actor);
    return {
      notice: "APNIVA coordinates appointments and logistics. Medical care is provided only by qualified, authorised professionals.",
      items: await this.prisma.careCoordination.findMany({ where: customerId ? { customerId: { in: customerId } } : {}, orderBy: { createdAt: "desc" } }),
    };
  }

  async saveTenant(actor: Actor, input: Record<string, unknown>) {
    const property = await this.prisma.property.findFirst({ where: { id: String(input.propertyId), deletedAt: null } });
    if (!property) throw new AppException("NOT_FOUND", "That property was not found.", 404);
    await this.access.assertCustomer(actor, property.customerId);
    return this.prisma.tenant.create({
      data: {
        propertyId: property.id,
        fullName: String(input.fullName),
        phone: (input.phone as string | null) || null,
        email: (input.email as string | null) || null,
        leaseStart: new Date(String(input.leaseStart)),
        leaseEnd: input.leaseEnd ? new Date(String(input.leaseEnd)) : null,
        rentAmount: String(input.rentAmount),
        currency: String(input.currency || "INR"),
        notes: (input.notes as string | null) || null,
      },
    });
  }

  async listTenants(actor: Actor) {
    const ids = actor.permissions.includes("rentals.manage") ? undefined : await this.customerFilter(actor);
    return {
      items: await this.prisma.tenant.findMany({
        where: { deletedAt: null, ...(ids ? { property: { customerId: { in: ids } } } : {}) },
        include: { property: true, rents: { orderBy: { createdAt: "desc" } } },
      }),
    };
  }

  async saveRent(actor: Actor, input: { tenantId: string; periodLabel: string; amount: string; currency: string; notes?: string }) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: input.tenantId }, include: { property: true } });
    if (!tenant) throw new AppException("NOT_FOUND", "That tenant was not found.", 404);
    await this.access.assertCustomer(actor, tenant.property.customerId);
    return this.prisma.rentRecord.create({ data: { ...input, status: "EXPECTED" } });
  }

  async updateRent(actor: Actor, id: string, input: { status: "EXPECTED" | "COORDINATED" | "RECEIVED" | "OVERDUE"; notes?: string }) {
    const rent = await this.prisma.rentRecord.findUnique({ where: { id }, include: { tenant: { include: { property: true } } } });
    if (!rent) throw new AppException("NOT_FOUND", "That rent record was not found.", 404);
    await this.access.assertCustomer(actor, rent.tenant.property.customerId);
    if (input.status === "RECEIVED" && actor.customerId !== rent.tenant.property.customerId && !actor.permissions.includes("payments.record")) {
      throw new AppException("FORBIDDEN", "Only the customer, or finance staff, can confirm that rent was received.", 403);
    }
    if (input.status === "COORDINATED" && !actor.relationshipManagerId && !actor.permissions.includes("rentals.manage") && actor.customerId !== rent.tenant.property.customerId) {
      throw new AppException("FORBIDDEN", "You cannot update this rent record.", 403);
    }
    return this.prisma.rentRecord.update({
      where: { id },
      data: {
        status: input.status,
        notes: input.notes,
        customerAuthorizedAt: input.status === "RECEIVED" ? new Date() : undefined,
      },
    });
  }

  async listTickets(actor: Actor) {
    const where: Prisma.SupportTicketWhereInput = actor.permissions.includes("support.manage")
      ? {}
      : actor.customerId
        ? { customerId: actor.customerId }
        : actor.providerId
          ? { providerId: actor.providerId }
          : { id: "__none__" };
    return { items: await this.prisma.supportTicket.findMany({ where, include: { messages: { orderBy: { createdAt: "asc" }, include: { author: { select: { displayName: true } } } } }, orderBy: { updatedAt: "desc" } }) };
  }

  async createTicket(actor: Actor, input: { subject: string; description: string; priority: "LOW" | "NORMAL" | "HIGH" }) {
    const number = await this.prisma.$transaction((tx) => this.codes.next(tx, "ticket", "SUP"));
    return this.prisma.supportTicket.create({
      data: {
        number,
        customerId: actor.customerId,
        providerId: actor.providerId,
        subject: input.subject,
        description: input.description,
        priority: input.priority,
        messages: { create: { authorId: actor.userId, body: input.description } },
      },
    });
  }

  async addMessage(actor: Actor, id: string, body: string) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!ticket) throw new AppException("NOT_FOUND", "That ticket was not found.", 404);
    const owns = ticket.customerId === actor.customerId || ticket.providerId === actor.providerId || actor.permissions.includes("support.manage");
    if (!owns) throw new AppException("FORBIDDEN", "You cannot update this ticket.", 403);
    const message = await this.prisma.supportMessage.create({ data: { ticketId: id, authorId: actor.userId, body } });
    await this.prisma.supportTicket.update({ where: { id }, data: { status: actor.permissions.includes("support.manage") ? "WAITING_ON_CUSTOMER" : "IN_PROGRESS" } });
    return message;
  }

  async setTicketStatus(actor: Actor, id: string, status: "OPEN" | "IN_PROGRESS" | "WAITING_ON_CUSTOMER" | "RESOLVED" | "CLOSED") {
    if (!actor.permissions.includes("support.manage")) throw new AppException("FORBIDDEN", "You cannot change ticket status.", 403);
    const ticket = await this.prisma.supportTicket.update({ where: { id }, data: { status, closedAt: status === "CLOSED" ? new Date() : null } });
    const owner = ticket.customerId
      ? await this.prisma.customerProfile.findUnique({ where: { id: ticket.customerId } })
      : null;
    if (owner) {
      await this.notifications.notify({ userId: owner.userId, event: "TICKET_UPDATED", title: "Support update", vars: { reference: ticket.number, status } });
    }
    return ticket;
  }

  private async mustVisit(actor: Actor, id: string) {
    const visit = await this.prisma.visit.findUnique({ where: { id } });
    if (!visit) throw new AppException("NOT_FOUND", "That visit was not found.", 404);
    if (visit.assigneeId === actor.userId || actor.permissions.includes("visits.manage.all")) return visit;
    if (actor.customerId === visit.customerId) return visit;
    await this.access.assertCustomer(actor, visit.customerId);
    return visit;
  }

  private async visitScope(actor: Actor): Promise<Prisma.VisitWhereInput> {
    if (actor.permissions.includes("visits.manage.all")) return {};
    if (actor.customerId && !actor.relationshipManagerId) return { customerId: actor.customerId };
    if (actor.relationshipManagerId) {
      const assignments = await this.prisma.customerAssignment.findMany({ where: { relationshipManagerId: actor.relationshipManagerId, isActive: true } });
      return { OR: [{ assigneeId: actor.userId }, { customerId: { in: assignments.map((item) => item.customerId) } }] };
    }
    return { assigneeId: actor.userId };
  }

  private async customerFilter(actor: Actor): Promise<string[]> {
    if (actor.customerId && !actor.relationshipManagerId) return [actor.customerId];
    if (actor.relationshipManagerId) {
      const rows = await this.prisma.customerAssignment.findMany({ where: { relationshipManagerId: actor.relationshipManagerId, isActive: true } });
      return rows.map((row) => row.customerId);
    }
    return [];
  }
}
