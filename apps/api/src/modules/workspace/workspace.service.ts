import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PRIVACY_POLICY_VERSION, presentFamilyMember, type FamilyVisibility } from "@apniva/shared";
import { AccessService } from "../../common/access.service";
import type { Actor } from "../../common/actor";
import { AuditService } from "../../common/audit.service";
import { AppException } from "../../common/http";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class WorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async assignedCustomers(actor: Actor) {
    const include = {
      user: { select: { id: true, email: true, phone: true, status: true } },
      properties: { where: { deletedAt: null }, select: { id: true, name: true, city: true } },
      familyMembers: { where: { deletedAt: null }, select: { id: true, fullName: true, relationship: true, city: true } },
      assignments: { where: { isActive: true }, include: { relationshipManager: { include: { user: { select: { displayName: true } } } } } },
    };
    if (actor.permissions.includes("customers.read.all")) {
      const items = await this.prisma.customerProfile.findMany({ where: { deletedAt: null }, include, orderBy: { fullName: "asc" }, take: 200 });
      return { items };
    }
    if (!actor.relationshipManagerId || !actor.permissions.includes("customers.read.assigned")) {
      throw new AppException("FORBIDDEN", "You can only open customers assigned to you.", 403);
    }
    const assignments = await this.prisma.customerAssignment.findMany({
      where: { relationshipManagerId: actor.relationshipManagerId, isActive: true, customer: { deletedAt: null } },
      include: { customer: { include } },
      orderBy: { assignedAt: "desc" },
    });
    return { items: assignments.map((item) => item.customer) };
  }

  async me(actor: Actor) {
    if (!actor.customerId) throw new AppException("FORBIDDEN", "This account is not a customer profile.", 403);
    return this.prisma.customerProfile.findUniqueOrThrow({
      where: { id: actor.customerId },
      include: {
        addresses: { where: { deletedAt: null } },
        user: { select: { email: true, phone: true, locale: true, timezone: true, displayName: true } },
      },
    });
  }

  async updateProfile(actor: Actor, input: {
    fullName: string;
    phone?: string;
    countryOfResidence: string;
    cityOfResidence: string;
    homeCity: string;
    preferredLanguage: string;
    preferredCurrency: string;
    timezone: string;
  }) {
    if (!actor.customerId) throw new AppException("FORBIDDEN", "This account is not a customer profile.", 403);
    if (!actor.phone && !input.phone) throw new AppException("VALIDATION_ERROR", "Add a mobile number with country code.", 422);
    await this.prisma.user.update({
      where: { id: actor.userId },
      data: {
        displayName: input.fullName,
        locale: input.preferredLanguage,
        timezone: input.timezone,
        ...(input.phone ? { phone: input.phone } : {}),
      },
    });
    return this.prisma.customerProfile.update({
      where: { id: actor.customerId },
      data: {
        fullName: input.fullName,
        countryOfResidence: input.countryOfResidence,
        cityOfResidence: input.cityOfResidence,
        homeCity: input.homeCity,
        preferredCurrency: input.preferredCurrency,
        onboardingCompletedAt: new Date(),
      },
    });
  }

  async dashboard(actor: Actor) {
    if (!actor.customerId) throw new AppException("FORBIDDEN", "This account is not a customer profile.", 403);
    const customerId = actor.customerId;
    const [profile, bookings, properties, family, emergencies, unread, assignment, subscription] = await Promise.all([
      this.prisma.customerProfile.findUniqueOrThrow({ where: { id: customerId }, include: { user: { select: { timezone: true, locale: true } } } }),
      this.prisma.booking.findMany({
        where: { customerId, deletedAt: null, status: { notIn: ["CANCELLED", "REJECTED", "COMPLETED"] } },
        include: { service: true },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
      this.prisma.property.count({ where: { customerId, deletedAt: null } }),
      this.prisma.familyMember.count({ where: { customerId, deletedAt: null } }),
      this.prisma.emergencyRequest.count({ where: { customerId, status: { notIn: ["RESOLVED", "CLOSED"] } } }),
      this.prisma.notification.count({ where: { userId: actor.userId, readAt: null } }),
      this.prisma.customerAssignment.findFirst({
        where: { customerId, isActive: true },
        include: { relationshipManager: { include: { user: { select: { displayName: true, phone: true, email: true } } } } },
      }),
      this.prisma.subscription.findFirst({
        where: { customerId, status: { in: ["ACTIVE", "TRIALING", "PAST_DUE", "PENDING_PAYMENT"] } },
        include: { plan: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    const activity = await this.prisma.bookingStatusHistory.findMany({
      where: { booking: { customerId } },
      include: { booking: { select: { referenceCode: true } } },
      orderBy: { createdAt: "desc" },
      take: 8,
    });
    return {
      name: profile.fullName,
      timezone: profile.user.timezone,
      locale: profile.user.locale,
      onboardingComplete: Boolean(profile.onboardingCompletedAt),
      counts: { properties, family, emergencies, unread },
      pendingApprovals: bookings.filter((item) => item.status === "AWAITING_CUSTOMER_APPROVAL" || item.status === "AWAITING_CUSTOMER_CONFIRMATION").length,
      bookings: bookings.map((item) => ({ id: item.id, referenceCode: item.referenceCode, status: item.status, service: item.service.name, preferredDate: item.preferredDate })),
      manager: assignment
        ? {
            name: assignment.relationshipManager.user.displayName,
            phone: assignment.relationshipManager.user.phone,
            email: assignment.relationshipManager.user.email,
            employeeCode: assignment.relationshipManager.employeeCode,
          }
        : null,
      subscription: subscription
        ? { id: subscription.id, name: subscription.plan.name, status: subscription.status, visitLimit: subscription.plan.visitLimit, visitsUsed: subscription.visitsUsed }
        : null,
      activity: activity.map((item) => ({ reference: item.booking.referenceCode, to: item.toStatus, note: item.note, at: item.createdAt })),
    };
  }

  async listFamily(actor: Actor, customerId?: string) {
    const id = await this.access.resolveCustomerId(actor, customerId);
    const rows = await this.prisma.familyMember.findMany({ where: { customerId: id, deletedAt: null }, orderBy: { fullName: "asc" } });
    return { items: await Promise.all(rows.map((row) => this.presentFamily(actor, row))) };
  }

  async saveFamily(actor: Actor, input: Record<string, unknown>, familyId?: string) {
    const customerId = familyId
      ? (await this.ownedFamily(actor, familyId)).customerId
      : await this.access.resolveCustomerId(actor, typeof input.customerId === "string" ? input.customerId : undefined);
    if (actor.customerId !== customerId && !actor.permissions.includes("customers.update.all") && !actor.relationshipManagerId) {
      throw new AppException("FORBIDDEN", "You cannot edit this family profile.", 403);
    }
    if (actor.relationshipManagerId && actor.customerId !== customerId) await this.access.assertCustomer(actor, customerId);
    const medical = input.medicalInfo as Prisma.InputJsonValue | null | undefined;
    const consent = Boolean(input.medicalConsent);
    if (medical && !consent) throw new AppException("CONSENT_REQUIRED", "Medical details can be saved only with explicit consent.", 422);
    const data = {
      fullName: String(input.fullName),
      relationship: String(input.relationship),
      dateOfBirth: input.dateOfBirth ? new Date(String(input.dateOfBirth)) : null,
      phone: (input.phone as string | null) || null,
      email: (input.email as string | null) || null,
      addressLine: (input.addressLine as string | null) || null,
      city: (input.city as string | null) || null,
      state: (input.state as string | null) || null,
      postalCode: (input.postalCode as string | null) || null,
      emergencyContacts: (input.emergencyContacts || []) as Prisma.InputJsonValue,
      preferredHospital: (input.preferredHospital as string | null) || null,
      doctorName: (input.doctorName as string | null) || null,
      doctorPhone: (input.doctorPhone as string | null) || null,
      doctorSpecialty: (input.doctorSpecialty as string | null) || null,
      medicalInfo: consent ? medical || undefined : Prisma.JsonNull,
      assistancePreferences: (input.assistancePreferences || []) as Prisma.InputJsonValue,
      accessibilityRequirements: (input.accessibilityRequirements as string | null) || null,
      propertyId: (input.propertyId as string | null) || null,
    };
    const saved = familyId
      ? await this.prisma.familyMember.update({ where: { id: familyId }, data })
      : await this.prisma.familyMember.create({ data: { ...data, customerId } });
    if (consent) {
      await this.prisma.consent.create({
        data: { userId: actor.userId, subjectType: "FAMILY_MEMBER", subjectId: saved.id, purpose: "MEDICAL_DATA", policyVersion: PRIVACY_POLICY_VERSION, granted: true },
      });
    } else if (familyId) {
      await this.prisma.consent.updateMany({
        where: { subjectType: "FAMILY_MEMBER", subjectId: familyId, purpose: "MEDICAL_DATA", revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    await this.audit.log({ actorId: actor.userId, action: familyId ? "family.updated" : "family.created", entityType: "FamilyMember", entityId: saved.id, metadata: { consent } });
    return this.presentFamily(actor, saved);
  }

  async removeFamily(actor: Actor, id: string) {
    await this.ownedFamily(actor, id);
    await this.prisma.familyMember.update({ where: { id }, data: { deletedAt: new Date(), medicalInfo: Prisma.JsonNull } });
    return { removed: true };
  }

  async listProperties(actor: Actor, customerId?: string) {
    const id = await this.access.resolveCustomerId(actor, customerId);
    const items = await this.prisma.property.findMany({ where: { customerId: id, deletedAt: null }, orderBy: { name: "asc" } });
    return { items };
  }

  async saveProperty(actor: Actor, input: Record<string, unknown>, propertyId?: string) {
    const existing = propertyId ? await this.prisma.property.findFirst({ where: { id: propertyId, deletedAt: null } }) : null;
    if (propertyId && !existing) throw new AppException("NOT_FOUND", "That property was not found.", 404);
    const customerId = existing ? existing.customerId : await this.access.resolveCustomerId(actor, undefined);
    if (existing) await this.access.assertCustomer(actor, existing.customerId);
    const canAssign = actor.permissions.includes("bookings.assign");
    const data = {
      name: String(input.name),
      type: input.type as never,
      ownershipType: input.ownershipType as never,
      line1: String(input.line1),
      line2: (input.line2 as string | null) || null,
      city: String(input.city),
      state: String(input.state),
      postalCode: String(input.postalCode),
      countryCode: String(input.countryCode || "IN"),
      latitude: (input.latitude as number | null) ?? null,
      longitude: (input.longitude as number | null) ?? null,
      rooms: (input.rooms as number | null) ?? null,
      accessInstructions: (input.accessInstructions as string | null) || null,
      emergencyContacts: (input.emergencyContacts || []) as Prisma.InputJsonValue,
      notes: (input.notes as string | null) || null,
      ...(canAssign ? { coordinatorId: (input.coordinatorId as string | null) || null } : {}),
    };
    const saved = existing
      ? await this.prisma.property.update({ where: { id: existing.id }, data })
      : await this.prisma.property.create({ data: { ...data, customerId } });
    return saved;
  }

  async removeProperty(actor: Actor, id: string) {
    const property = await this.prisma.property.findFirst({ where: { id, deletedAt: null } });
    if (!property) throw new AppException("NOT_FOUND", "That property was not found.", 404);
    await this.access.assertCustomer(actor, property.customerId);
    const active = await this.prisma.booking.count({
      where: { propertyId: id, status: { notIn: ["COMPLETED", "CANCELLED", "REJECTED"] }, deletedAt: null },
    });
    if (active) throw new AppException("CONFLICT", "This home still has an open request.", 409);
    await this.prisma.property.update({ where: { id }, data: { deletedAt: new Date() } });
    return { removed: true };
  }

  private async ownedFamily(actor: Actor, id: string) {
    const row = await this.prisma.familyMember.findFirst({ where: { id, deletedAt: null } });
    if (!row) throw new AppException("NOT_FOUND", "That family profile was not found.", 404);
    await this.access.assertCustomer(actor, row.customerId);
    if (!actor.permissions.includes("family.manage.own") && !actor.permissions.includes("customers.update.all") && actor.customerId !== row.customerId && !actor.relationshipManagerId) {
      throw new AppException("FORBIDDEN", "You cannot edit this family profile.", 403);
    }
    return row;
  }

  private async presentFamily(actor: Actor, row: {
    id: string;
    fullName: string;
    relationship: string;
    preferredHospital: string | null;
    doctorName: string | null;
    doctorPhone: string | null;
    doctorSpecialty: string | null;
    medicalInfo: Prisma.JsonValue;
    customerId: string;
    [key: string]: unknown;
  }) {
    const consent = await this.prisma.consent.findFirst({
      where: { subjectType: "FAMILY_MEMBER", subjectId: row.id, purpose: "MEDICAL_DATA", granted: true, revokedAt: null },
    });
    const viewer: FamilyVisibility = actor.customerId === row.customerId
      ? "owner"
      : actor.permissions.includes("family.medical.read")
        ? "medical_officer"
        : actor.relationshipManagerId
          ? "assigned"
          : "admin";
    const presented = presentFamilyMember(
      {
        id: row.id,
        fullName: row.fullName,
        relationship: row.relationship,
        preferredHospital: row.preferredHospital,
        doctorName: row.doctorName,
        doctorPhone: row.doctorPhone,
        doctorSpecialty: row.doctorSpecialty,
        medicalInfo: (row.medicalInfo as never) || null,
        medicalConsent: Boolean(consent),
      },
      viewer,
    );
    return { ...row, medicalInfo: presented.medicalInfo, medicalConsent: Boolean(consent) };
  }
}
