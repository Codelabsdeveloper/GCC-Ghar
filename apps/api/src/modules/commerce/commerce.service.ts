import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { assertUpload, fromMinor, proratedCreditMinor, quoteTotals, toMinor } from "@apniva/shared";
import { env, integrationStatus } from "../../config/env";
import { AccessService } from "../../common/access.service";
import type { Actor } from "../../common/actor";
import { AuditService } from "../../common/audit.service";
import { AppException, money, pageMeta } from "../../common/http";
import { encryptField } from "../../common/security";
import { CodesService } from "../../common/codes.service";
import { PrismaService } from "../../prisma/prisma.service";
import { PaymentsGateway } from "../../integrations/payments.service";
import { StorageService } from "../../integrations/storage.service";
import { NotificationsService } from "../notifications/notifications.service";
import bcrypt from "bcrypt";

@Injectable()
export class CommerceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly codes: CodesService,
    private readonly gateway: PaymentsGateway,
    private readonly storage: StorageService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async publicConfig() {
    const [announcement, bank, countries, currencies, languages] = await Promise.all([
      this.prisma.systemSetting.findUnique({ where: { key: "announcement" } }),
      this.prisma.systemSetting.findUnique({ where: { key: "company.bank" } }),
      this.prisma.country.findMany({ orderBy: { name: "asc" } }),
      this.prisma.currency.findMany({ where: { isActive: true } }),
      this.prisma.language.findMany({ where: { isActive: true } }),
    ]);
    const bankValue = (bank?.value || {}) as { accountNumber?: string };
    return {
      brand: { name: env.BRAND_NAME, tagline: env.BRAND_TAGLINE },
      announcement: announcement?.value || { enabled: false, message: "" },
      integrations: integrationStatus(),
      payments: this.gateway.status(),
      bankConfigured: Boolean(bankValue.accountNumber),
      countries,
      currencies,
      languages,
    };
  }

  async emergencyDirectory(country = "IN", city?: string) {
    const items = await this.prisma.emergencyDirectory.findMany({
      where: { countryCode: country, OR: [{ city: null }, ...(city ? [{ city }] : [])] },
      orderBy: { sortOrder: "asc" },
    });
    return { items };
  }

  async categories() {
    const items = await this.prisma.serviceCategory.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: { sortOrder: "asc" },
      include: { services: { where: { isActive: true, deletedAt: null }, orderBy: { name: "asc" } } },
    });
    return { items: items.map((category) => ({ ...category, services: category.services.map((service) => ({ ...service, basePrice: money(service.basePrice) })) })) };
  }

  async saveCategory(input: { code: string; name: string; description?: string; sortOrder: number; isActive: boolean }, id?: string) {
    if (id) return this.prisma.serviceCategory.update({ where: { id }, data: input });
    return this.prisma.serviceCategory.create({ data: input });
  }

  async saveService(input: Record<string, unknown>, id?: string) {
    const data = {
      categoryId: String(input.categoryId),
      code: String(input.code),
      name: String(input.name),
      description: String(input.description),
      pricingType: input.pricingType as never,
      basePrice: (input.basePrice as string | null) || null,
      currency: String(input.currency || "INR"),
      isRecurringAllowed: Boolean(input.isRecurringAllowed),
      requiresQuotation: input.requiresQuotation !== false,
      isActive: input.isActive !== false,
    };
    return id ? this.prisma.service.update({ where: { id }, data }) : this.prisma.service.create({ data });
  }

  async plans() {
    const items = await this.prisma.subscriptionPlan.findMany({
      where: { isActive: true, isPublic: true, deletedAt: null },
      orderBy: { sortOrder: "asc" },
      include: { services: { include: { service: true } } },
    });
    return { items: items.map((plan) => this.planView(plan)) };
  }

  async allPlans() {
    const items = await this.prisma.subscriptionPlan.findMany({
      where: { deletedAt: null },
      orderBy: { sortOrder: "asc" },
      include: { services: { include: { service: true } } },
    });
    return { items: items.map((plan) => this.planView(plan)) };
  }

  async savePlan(
    actor: Actor,
    input: {
      code: string;
      name: string;
      description: string;
      price: string;
      currency: string;
      billingFrequency: "MONTHLY" | "QUARTERLY" | "YEARLY";
      visitLimit?: number | null;
      benefits: string[];
      additionalChargeNote: string;
      trialDays: number;
      isActive: boolean;
      isPublic: boolean;
      serviceIds: string[];
    },
    id?: string,
  ) {
    const data = {
      code: input.code,
      name: input.name,
      description: input.description,
      price: input.price,
      currency: input.currency,
      billingFrequency: input.billingFrequency,
      visitLimit: input.visitLimit ?? null,
      benefits: input.benefits,
      additionalChargeNote: input.additionalChargeNote,
      trialDays: input.trialDays,
      isActive: input.isActive,
      isPublic: input.isPublic,
    };
    const plan = await this.prisma.$transaction(async (tx) => {
      const saved = id ? await tx.subscriptionPlan.update({ where: { id }, data }) : await tx.subscriptionPlan.create({ data });
      await tx.subscriptionPlanService.deleteMany({ where: { planId: saved.id } });
      if (input.serviceIds.length) {
        await tx.subscriptionPlanService.createMany({
          data: input.serviceIds.map((serviceId) => ({ planId: saved.id, serviceId, serviceChargeIncluded: false })),
        });
      }
      return tx.subscriptionPlan.findUniqueOrThrow({ where: { id: saved.id }, include: { services: { include: { service: true } } } });
    });
    await this.audit.log({ actorId: actor.userId, action: id ? "plan.updated" : "plan.created", entityType: "SubscriptionPlan", entityId: plan.id });
    return this.planView(plan);
  }

  async mySubscription(actor: Actor) {
    if (!actor.customerId) return { subscription: null };
    const subscription = await this.prisma.subscription.findFirst({
      where: { customerId: actor.customerId },
      include: { plan: true },
      orderBy: { createdAt: "desc" },
    });
    return { subscription };
  }

  async subscribe(actor: Actor, planId: string) {
    if (!actor.customerId) throw new AppException("FORBIDDEN", "Only a customer can subscribe.", 403);
    const plan = await this.prisma.subscriptionPlan.findFirst({ where: { id: planId, isActive: true, deletedAt: null } });
    if (!plan) throw new AppException("NOT_FOUND", "That plan is not available.", 404);
    const current = await this.prisma.subscription.findFirst({ where: { customerId: actor.customerId, status: { in: ["ACTIVE", "TRIALING", "PAST_DUE", "PENDING_PAYMENT"] } } });
    if (current) throw new AppException("CONFLICT", "You already have a subscription. Change or cancel it first.", 409);
    const now = new Date();
    const trial = plan.trialDays > 0;
    const periodEnd = this.addPeriod(now, plan.billingFrequency);
    return this.prisma.$transaction(async (tx) => {
      const subscription = await tx.subscription.create({
        data: {
          customerId: actor.customerId!,
          planId: plan.id,
          status: trial ? "TRIALING" : "PENDING_PAYMENT",
          startedAt: trial ? now : null,
          currentPeriodStart: now,
          currentPeriodEnd: trial ? new Date(now.getTime() + plan.trialDays * 86400000) : periodEnd,
          trialEndsAt: trial ? new Date(now.getTime() + plan.trialDays * 86400000) : null,
        },
      });
      const invoice = await this.invoiceFor(tx, actor.customerId!, subscription.id, plan.name, plan.price.toFixed(2), plan.currency);
      return { subscription, invoice, note: plan.additionalChargeNote };
    });
  }

  async changePlan(actor: Actor, planId: string) {
    if (!actor.customerId) throw new AppException("FORBIDDEN", "Only a customer can change a plan.", 403);
    const subscription = await this.prisma.subscription.findFirst({
      where: { customerId: actor.customerId, status: { in: ["ACTIVE", "TRIALING"] } },
      include: { plan: true },
    });
    if (!subscription?.currentPeriodStart || !subscription.currentPeriodEnd) {
      throw new AppException("INVALID_STATE", "There is no active plan to change.", 409);
    }
    const next = await this.prisma.subscriptionPlan.findFirst({ where: { id: planId, isActive: true, deletedAt: null } });
    if (!next) throw new AppException("NOT_FOUND", "That plan is not available.", 404);
    const now = new Date();
    const remainingNew = proratedCreditMinor(toMinor(next.price.toFixed(2)), subscription.currentPeriodStart, subscription.currentPeriodEnd, now);
    const remainingOld = proratedCreditMinor(toMinor(subscription.plan.price.toFixed(2)), subscription.currentPeriodStart, subscription.currentPeriodEnd, now);
    const delta = remainingNew - remainingOld;
    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.subscription.update({ where: { id: subscription.id }, data: { planId: next.id } });
      if (delta > 0) await this.invoiceFor(tx, actor.customerId!, saved.id, `Plan change to ${next.name}`, fromMinor(delta), next.currency);
      return saved;
    });
    return {
      subscription: updated,
      amountDue: delta > 0 ? fromMinor(delta) : "0.00",
      note: delta < 0 ? "The lower plan applies now. Unused time is not refunded automatically. Ask support if you need a refund reviewed." : next.additionalChargeNote,
    };
  }

  async cancelPlan(actor: Actor) {
    if (!actor.customerId) throw new AppException("FORBIDDEN", "Only a customer can cancel.", 403);
    const subscription = await this.prisma.subscription.findFirst({ where: { customerId: actor.customerId, status: { in: ["ACTIVE", "TRIALING", "PAST_DUE", "PENDING_PAYMENT"] } } });
    if (!subscription) throw new AppException("NOT_FOUND", "There is no subscription to cancel.", 404);
    return this.prisma.subscription.update({ where: { id: subscription.id }, data: { cancelAtPeriodEnd: true, cancelledAt: new Date() } });
  }

  async payments(actor: Actor, query: { page: number; pageSize: number }) {
    const where: Prisma.PaymentWhereInput = actor.permissions.includes("payments.read.all")
      ? {}
      : actor.customerId
        ? { customerId: actor.customerId }
        : actor.providerId
          ? { booking: { assignedProviderId: actor.providerId } }
          : { id: "__none__" };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.payment.count({ where }),
      this.prisma.payment.findMany({ where, include: { invoice: true, booking: { select: { referenceCode: true } } }, orderBy: { createdAt: "desc" }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    ]);
    return { items, meta: pageMeta(query.page, query.pageSize, total) };
  }

  async paymentIntent(actor: Actor, id: string, method: "MANUAL" | "RAZORPAY" | "INTERNATIONAL") {
    const payment = await this.ownedPayment(actor, id);
    if (payment.status === "CAPTURED") throw new AppException("CONFLICT", "This payment is already recorded.", 409);
    if (method === "MANUAL") {
      const bank = await this.prisma.systemSetting.findUnique({ where: { key: "company.bank" } });
      await this.prisma.payment.update({ where: { id }, data: { provider: "MANUAL" } });
      const details = (bank?.value || {}) as { accountNumber?: string; accountName?: string; bankName?: string; ifsc?: string; instructions?: string };
      return {
        method,
        configured: Boolean(details.accountNumber),
        bank: details.accountNumber ? details : null,
        message: details.accountNumber ? "Transfer the amount and submit the reference." : "Bank details are not configured yet. Your relationship manager will share them.",
      };
    }
    const receipt = payment.invoiceId || payment.id;
    if (method === "RAZORPAY") {
      const order = await this.gateway.razorpayOrder(payment.amount.toFixed(2), payment.currency, receipt);
      await this.prisma.payment.update({ where: { id }, data: { provider: "RAZORPAY", providerRef: order.orderId } });
      return { method, ...order, currency: payment.currency, amount: money(payment.amount) };
    }
    const order = await this.gateway.internationalOrder(payment.amount.toFixed(2), payment.currency, receipt);
    await this.prisma.payment.update({ where: { id }, data: { provider: "INTERNATIONAL", providerRef: order.orderId } });
    return { method, ...order, currency: payment.currency, amount: money(payment.amount) };
  }

  async manualProof(actor: Actor, id: string, reference: string, note?: string) {
    const payment = await this.ownedPayment(actor, id);
    return this.prisma.payment.update({ where: { id: payment.id }, data: { status: "PROOF_SUBMITTED", manualReference: reference, metadata: note ? { note } : undefined } });
  }

  async confirmPayment(actor: Actor, id: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id }, include: { invoice: true, customer: true } });
    if (!payment) throw new AppException("NOT_FOUND", "That payment was not found.", 404);
    const updated = await this.prisma.payment.update({ where: { id }, data: { status: "CAPTURED", paidAt: new Date() } });
    if (payment.invoiceId) await this.prisma.invoice.update({ where: { id: payment.invoiceId }, data: { status: "PAID", paidAt: new Date() } });
    if (payment.subscriptionId) {
      const subscription = await this.prisma.subscription.findUnique({ where: { id: payment.subscriptionId }, include: { plan: true } });
      if (subscription && subscription.status !== "ACTIVE") {
        const start = new Date();
        await this.prisma.subscription.update({
          where: { id: subscription.id },
          data: { status: "ACTIVE", startedAt: subscription.startedAt || start, currentPeriodStart: start, currentPeriodEnd: this.addPeriod(start, subscription.plan.billingFrequency) },
        });
      }
    }
    await this.notifications.notify({
      userId: payment.customer.userId,
      event: "PAYMENT_RECEIVED",
      title: "Payment received",
      vars: { amount: `${payment.currency} ${payment.amount.toFixed(2)}`, reference: payment.invoice?.number || payment.id },
    });
    await this.audit.log({ actorId: actor.userId === "system" ? null : actor.userId, action: "payment.confirmed", entityType: "Payment", entityId: id });
    return updated;
  }

  async requestRefund(actor: Actor, id: string, reason: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (!payment || payment.status !== "CAPTURED") throw new AppException("INVALID_STATE", "Only a captured payment can be refunded.", 409);
    const refund = await this.prisma.refund.create({ data: { paymentId: id, amount: payment.amount, currency: payment.currency, reason, status: "REQUESTED" } });
    await this.audit.log({ actorId: actor.userId, action: "payment.refund_requested", entityType: "Refund", entityId: refund.id, metadata: { reason } });
    return {
      refund,
      message: payment.provider === "MANUAL" || !integrationStatus().razorpay
        ? "The refund is queued for manual processing. It is not complete until finance marks it paid."
        : "The refund request is recorded. Complete it in the payment gateway, then mark it here.",
    };
  }

  async providerMe(actor: Actor) {
    if (!actor.providerId) throw new AppException("FORBIDDEN", "This account is not a provider.", 403);
    return this.prisma.providerProfile.findUniqueOrThrow({
      where: { id: actor.providerId },
      include: { services: { include: { service: true } }, areas: { include: { city: true } }, documents: true, user: { select: { displayName: true, email: true, phone: true } } },
    });
  }

  async updateProvider(actor: Actor, input: Record<string, unknown>) {
    if (!actor.providerId) throw new AppException("FORBIDDEN", "This account is not a provider.", 403);
    let bankAccountEncrypted: string | undefined;
    let bankLast4: string | undefined;
    if (input.bankAccountNumber) {
      if (!env.ENCRYPTION_KEY) throw new AppException("CONFIG_MISSING", "Full account numbers need ENCRYPTION_KEY. You can still share the last four digits with operations.", 503);
      const account = String(input.bankAccountNumber);
      bankLast4 = account.slice(-4);
      bankAccountEncrypted = encryptField(account, env.ENCRYPTION_KEY);
    }
    await this.prisma.providerService.deleteMany({ where: { providerId: actor.providerId } });
    await this.prisma.providerServiceArea.deleteMany({ where: { providerId: actor.providerId } });
    return this.prisma.providerProfile.update({
      where: { id: actor.providerId },
      data: {
        businessName: String(input.businessName),
        bio: (input.bio as string | null) || null,
        bankHolderName: (input.bankHolderName as string | null) || null,
        bankIfsc: input.bankIfsc ? String(input.bankIfsc).toUpperCase() : null,
        bankLast4,
        bankAccountEncrypted,
        services: { create: (input.serviceIds as string[]).map((serviceId) => ({ serviceId })) },
        areas: { create: (input.operatingCityIds as string[]).map((cityId) => ({ cityId })) },
      },
    });
  }

  async addProviderDocument(actor: Actor, type: string, file: Buffer, fileName: string) {
    if (!actor.providerId) throw new AppException("FORBIDDEN", "This account is not a provider.", 403);
    const mime = assertUpload(new Uint8Array(file));
    const key = await this.storage.save(file, this.extension(mime), mime);
    const doc = await this.prisma.providerDocument.create({
      data: { providerId: actor.providerId, type, storageKey: key, fileName, mimeType: mime, sizeBytes: file.length },
    });
    await this.prisma.providerProfile.update({ where: { id: actor.providerId }, data: { verificationStatus: "DOCUMENTS_SUBMITTED" } });
    return doc;
  }

  async earnings(actor: Actor) {
    if (!actor.providerId) throw new AppException("FORBIDDEN", "This account is not a provider.", 403);
    const items = await this.prisma.providerEarning.findMany({ where: { providerId: actor.providerId }, include: { booking: { select: { referenceCode: true } } }, orderBy: { createdAt: "desc" } });
    const pending = items.filter((item) => item.status !== "PAID").reduce((sum, item) => sum + toMinor(item.netAmount.toFixed(2)), 0);
    return { items, pendingNet: fromMinor(pending) };
  }

  async reviewProvider(actor: Actor, id: string, status: "VERIFIED" | "REJECTED", note?: string) {
    const provider = await this.prisma.providerProfile.update({
      where: { id },
      data: { verificationStatus: status, verificationNote: note },
      include: { user: true },
    });
    if (status === "VERIFIED") {
      await this.notifications.notify({ userId: provider.userId, event: "PROVIDER_VERIFIED", title: "Profile verified", vars: { name: provider.user.displayName } });
    }
    await this.audit.log({ actorId: actor.userId, action: "provider.reviewed", entityType: "ProviderProfile", entityId: id, metadata: { status } });
    return provider;
  }

  async metrics() {
    const start = new Date();
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    const [customers, activeCustomers, providers, verifiedProviders, bookings, pendingBookings, completedBookings, emergencies, payments, rating] = await Promise.all([
      this.prisma.customerProfile.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { status: "ACTIVE", deletedAt: null, customerProfile: { isNot: null } } }),
      this.prisma.providerProfile.count({ where: { deletedAt: null } }),
      this.prisma.providerProfile.count({ where: { verificationStatus: "VERIFIED", deletedAt: null } }),
      this.prisma.booking.count({ where: { deletedAt: null } }),
      this.prisma.booking.count({ where: { deletedAt: null, status: { in: ["SUBMITTED", "UNDER_REVIEW", "QUOTATION_PENDING", "AWAITING_CUSTOMER_APPROVAL"] } } }),
      this.prisma.booking.count({ where: { status: "COMPLETED" } }),
      this.prisma.emergencyRequest.count({ where: { status: { notIn: ["RESOLVED", "CLOSED"] } } }),
      this.prisma.payment.aggregate({ where: { status: "CAPTURED", paidAt: { gte: start } }, _sum: { amount: true } }),
      this.prisma.review.aggregate({ _avg: { rating: true } }),
    ]);
    const pendingPayments = await this.prisma.payment.count({ where: { status: { in: ["PENDING", "PROOF_SUBMITTED"] } } });
    return {
      customers,
      activeCustomers,
      providers,
      verifiedProviders,
      bookings,
      pendingBookings,
      completedBookings,
      emergencies,
      monthlyRevenue: money(payments._sum.amount) || "0.00",
      pendingPayments,
      satisfaction: rating._avg.rating ? Number(rating._avg.rating.toFixed(2)) : null,
    };
  }

  async adminCustomers(query: { page: number; pageSize: number; q?: string }) {
    const where: Prisma.CustomerProfileWhereInput = {
      deletedAt: null,
      ...(query.q
        ? { OR: [{ fullName: { contains: query.q, mode: "insensitive" } }, { user: { email: { contains: query.q, mode: "insensitive" } } }, { homeCity: { contains: query.q, mode: "insensitive" } }] }
        : {}),
    };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.customerProfile.count({ where }),
      this.prisma.customerProfile.findMany({
        where,
        include: { user: { select: { id: true, email: true, phone: true, status: true } }, assignments: { where: { isActive: true }, include: { relationshipManager: { include: { user: { select: { displayName: true } } } } } } },
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return { items, meta: pageMeta(query.page, query.pageSize, total) };
  }

  async assignManager(actor: Actor, customerId: string, relationshipManagerId: string, note?: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.customerAssignment.updateMany({ where: { customerId, isActive: true }, data: { isActive: false, unassignedAt: new Date() } });
      await tx.customerAssignment.create({ data: { customerId, relationshipManagerId, assignedById: actor.userId, note } });
    });
    await this.audit.log({ actorId: actor.userId, action: "customer.manager_assigned", entityType: "CustomerProfile", entityId: customerId });
    return { assigned: true };
  }

  async setUserStatus(actor: Actor, userId: string, status: "ACTIVE" | "SUSPENDED") {
    if (userId === actor.userId) throw new AppException("FORBIDDEN", "You cannot change your own access.", 403);
    const user = await this.prisma.user.update({ where: { id: userId }, data: { status } });
    await this.audit.log({ actorId: actor.userId, action: "user.status", entityType: "User", entityId: userId, metadata: { status } });
    return { id: user.id, status: user.status };
  }

  async createStaff(actor: Actor, input: { displayName: string; email: string; phone: string; password: string; role: "RELATIONSHIP_MANAGER" | "OPERATIONS" | "ADMIN" | "PROVIDER"; cities?: string[] }) {
    if (input.role === "ADMIN" && !actor.permissions.includes("admin.config")) {
      throw new AppException("FORBIDDEN", "Only a configuration administrator can create another administrator.", 403);
    }
    const role = await this.prisma.role.findUniqueOrThrow({ where: { code: input.role } });
    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
    const user = await this.prisma.user.create({
      data: {
        displayName: input.displayName,
        email: input.email.toLowerCase(),
        phone: input.phone,
        passwordHash,
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
        mustChangePassword: true,
        roles: { create: { roleId: role.id } },
        ...(input.role === "RELATIONSHIP_MANAGER"
          ? { relationshipManagerProfile: { create: { employeeCode: await this.prisma.$transaction((tx) => this.codes.next(tx, "rm", "RM")) } } }
          : {}),
        ...(input.role === "PROVIDER"
          ? { providerProfile: { create: { businessName: input.displayName, verificationStatus: "PENDING", commissionRate: await this.defaultCommission() } } }
          : {}),
      },
    });
    await this.audit.log({ actorId: actor.userId, action: "user.staff_created", entityType: "User", entityId: user.id, metadata: { role: input.role } });
    return { id: user.id, email: user.email, mustChangePassword: true };
  }

  async managers() {
    const items = await this.prisma.relationshipManagerProfile.findMany({ where: { isActive: true }, include: { user: { select: { displayName: true, email: true, phone: true } }, _count: { select: { assignments: { where: { isActive: true } } } } } });
    return { items };
  }

  async providers(query: { page: number; pageSize: number; status?: string }) {
    const where: Prisma.ProviderProfileWhereInput = { deletedAt: null, ...(query.status ? { verificationStatus: query.status as never } : {}) };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.providerProfile.count({ where }),
      this.prisma.providerProfile.findMany({ where, include: { user: { select: { displayName: true, email: true, phone: true } }, documents: true }, skip: (query.page - 1) * query.pageSize, take: query.pageSize, orderBy: { createdAt: "desc" } }),
    ]);
    return { items, meta: pageMeta(query.page, query.pageSize, total) };
  }

  async settings() {
    const items = await this.prisma.systemSetting.findMany({ orderBy: { key: "asc" } });
    return { items };
  }

  async updateSetting(actor: Actor, key: string, value: Prisma.InputJsonValue) {
    const saved = await this.prisma.systemSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
    await this.audit.log({ actorId: actor.userId, action: "settings.updated", entityType: "SystemSetting", entityId: key });
    return saved;
  }

  async roles() {
    const items = await this.prisma.role.findMany({ include: { permissions: { include: { permission: true } } }, orderBy: { name: "asc" } });
    return {
      items: items.map((role) => ({
        code: role.code,
        name: role.name,
        description: role.description,
        permissions: role.permissions.map((item) => item.permission.code),
      })),
    };
  }

  async setRolePermissions(actor: Actor, code: string, permissions: string[]) {
    const role = await this.prisma.role.findUniqueOrThrow({ where: { code } });
    const rows = await this.prisma.permission.findMany({ where: { code: { in: permissions } } });
    await this.prisma.$transaction([
      this.prisma.rolePermission.deleteMany({ where: { roleId: role.id } }),
      this.prisma.rolePermission.createMany({ data: rows.map((permission) => ({ roleId: role.id, permissionId: permission.id })) }),
    ]);
    await this.audit.log({ actorId: actor.userId, action: "role.permissions", entityType: "Role", entityId: role.id, metadata: { permissions } });
    return { updated: true };
  }

  async auditLog(query: { page: number; pageSize: number }) {
    const [total, items] = await this.prisma.$transaction([
      this.prisma.auditLog.count(),
      this.prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, skip: (query.page - 1) * query.pageSize, take: query.pageSize, include: { actor: { select: { displayName: true } } } }),
    ]);
    return { items, meta: pageMeta(query.page, query.pageSize, total) };
  }

  async saveFile(actor: Actor, file: Buffer, fileName: string, ownerType: string, ownerId: string, phase = "GENERAL") {
    const mime = assertUpload(new Uint8Array(file));
    await this.assertFileOwner(actor, ownerType, ownerId);
    const key = await this.storage.save(file, this.extension(mime), mime);
    return this.prisma.attachment.create({ data: { ownerType, ownerId, phase, fileName, mimeType: mime, sizeBytes: file.length, storageKey: key, uploadedById: actor.userId } });
  }

  async readFile(actor: Actor, id: string) {
    const file = await this.prisma.attachment.findFirst({ where: { id, deletedAt: null } });
    if (!file) throw new AppException("NOT_FOUND", "That file was not found.", 404);
    await this.assertFileOwner(actor, file.ownerType, file.ownerId);
    const bytes = await this.storage.read(file.storageKey);
    return { file, bytes };
  }

  async geocode(address: string) {
    if (!integrationStatus().maps) {
      throw new AppException("INTEGRATION_NOT_CONFIGURED", "Google Maps is not configured. Enter the address and coordinates manually.", 503);
    }
    const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
    url.searchParams.set("address", address);
    url.searchParams.set("key", env.GOOGLE_MAPS_API_KEY);
    const response = await fetch(url);
    const payload = (await response.json()) as { results?: { formatted_address: string; geometry: { location: { lat: number; lng: number } } }[] };
    const first = payload.results?.[0];
    if (!first) throw new AppException("NOT_FOUND", "No matching address was found.", 404);
    return { formatted: first.formatted_address, latitude: first.geometry.location.lat, longitude: first.geometry.location.lng };
  }

  async cities(serviceable?: string) {
    const items = await this.prisma.city.findMany({
      where: serviceable === "true" ? { isServiceable: true } : {},
      orderBy: [{ state: "asc" }, { name: "asc" }],
    });
    return { items };
  }

  private planView(plan: {
    price: { toFixed: (digits: number) => string };
    services: { serviceChargeIncluded: boolean; service: { id: string; name: string } }[];
    [key: string]: unknown;
  }) {
    return {
      ...plan,
      price: money(plan.price),
      services: plan.services.map((item) => ({ id: item.service.id, name: item.service.name, serviceChargeIncluded: item.serviceChargeIncluded })),
    };
  }

  private async invoiceFor(tx: Prisma.TransactionClient, customerId: string, subscriptionId: string, description: string, amount: string, currency: string) {
    const totals = quoteTotals([{ quantity: 1, unitPrice: amount }], "0");
    const number = await this.codes.next(tx, "invoice", "INV");
    const invoice = await tx.invoice.create({
      data: {
        number,
        customerId,
        subscriptionId,
        currency,
        subtotal: totals.subtotal,
        taxAmount: totals.tax,
        total: totals.total,
        status: "ISSUED",
        lineItems: [{ description, amount }],
      },
    });
    await tx.payment.create({
      data: { customerId, subscriptionId, invoiceId: invoice.id, amount: totals.total, currency, purpose: "SUBSCRIPTION", status: "PENDING", provider: "MANUAL" },
    });
    return invoice;
  }

  private addPeriod(start: Date, frequency: "MONTHLY" | "QUARTERLY" | "YEARLY") {
    const end = new Date(start);
    if (frequency === "MONTHLY") end.setMonth(end.getMonth() + 1);
    else if (frequency === "QUARTERLY") end.setMonth(end.getMonth() + 3);
    else end.setFullYear(end.getFullYear() + 1);
    return end;
  }

  private async ownedPayment(actor: Actor, id: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (!payment) throw new AppException("NOT_FOUND", "That payment was not found.", 404);
    if (actor.permissions.includes("payments.read.all") || payment.customerId === actor.customerId) return payment;
    throw new AppException("FORBIDDEN", "You cannot view this payment.", 403);
  }

  private async assertFileOwner(actor: Actor, ownerType: string, ownerId: string) {
    if (actor.permissions.includes("customers.read.all") || actor.permissions.includes("providers.read.all")) return;
    if (ownerType === "PROPERTY") {
      const property = await this.prisma.property.findUnique({ where: { id: ownerId } });
      if (property) return this.access.assertCustomer(actor, property.customerId);
    }
    if (ownerType === "BOOKING") {
      const booking = await this.prisma.booking.findUnique({ where: { id: ownerId } });
      if (booking) return this.access.assertBooking(actor, booking);
    }
    if (ownerType === "VISIT") {
      const visit = await this.prisma.visit.findUnique({ where: { id: ownerId } });
      if (visit) return this.access.assertCustomer(actor, visit.customerId);
    }
    if (ownerId === actor.userId || ownerId === actor.providerId || ownerId === actor.customerId) return;
    throw new AppException("FORBIDDEN", "You cannot access this file.", 403);
  }

  private async defaultCommission() {
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: "provider.defaultCommissionRate" } });
    const rate = setting && typeof setting.value === "object" && setting.value && "rate" in setting.value ? Number(setting.value.rate) : NaN;
    if (!Number.isFinite(rate)) throw new AppException("CONFIG_MISSING", "Set the default provider commission before creating a provider.", 503);
    return rate.toFixed(2);
  }

  async handleRazorpay(rawBody: Buffer, signature: string, event: { event?: string; payload?: { payment?: { entity?: { order_id?: string } } } }) {
    if (!this.gateway.verifyRazorpaySignature(rawBody, signature)) {
      throw new AppException("UNAUTHORIZED", "The payment webhook signature did not match.", 401);
    }
    const orderId = event.payload?.payment?.entity?.order_id;
    if (!orderId || event.event !== "payment.captured") return { ignored: true };
    const payment = await this.prisma.payment.findFirst({ where: { providerRef: orderId, provider: "RAZORPAY" } });
    if (!payment || payment.status === "CAPTURED") return { ignored: true };
    await this.confirmPayment({ userId: "system", permissions: ["payments.record"] } as Actor, payment.id);
    return { captured: true };
  }

  private extension(mime: string) {
    if (mime === "application/pdf") return ".pdf";
    if (mime === "image/png") return ".png";
    if (mime === "image/webp") return ".webp";
    return ".jpg";
  }
}
