import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { Actor } from "./actor";
import { AppException } from "./http";

@Injectable()
export class AccessService {
  constructor(private readonly prisma: PrismaService) {}

  private crossesCustomers(actor: Actor) {
    return actor.permissions.includes("customers.read.all") || Boolean(actor.relationshipManagerId);
  }

  async assertCustomer(actor: Actor, customerId: string) {
    if (actor.permissions.includes("customers.read.all") || actor.customerId === customerId) return;
    if (actor.relationshipManagerId) {
      const assignment = await this.prisma.customerAssignment.findFirst({
        where: { customerId, relationshipManagerId: actor.relationshipManagerId, isActive: true },
      });
      if (assignment) return;
    }
    throw new AppException("FORBIDDEN", "You do not have access to this customer.", 403);
  }

  async resolveCustomerId(actor: Actor, requested?: string | null): Promise<string> {
    if (actor.customerId && requested && requested !== actor.customerId && !this.crossesCustomers(actor)) {
      throw new AppException("FORBIDDEN", "You do not have access to this customer.", 403);
    }
    const customerId = actor.customerId && !this.crossesCustomers(actor) ? actor.customerId : requested || actor.customerId;
    if (!customerId) throw new AppException("VALIDATION_ERROR", "Choose a customer.", 422);
    await this.assertCustomer(actor, customerId);
    return customerId;
  }

  async assertBooking(actor: Actor, booking: { customerId: string; assignedProviderId: string | null }) {
    if (actor.permissions.includes("bookings.read.all")) return;
    if (actor.customerId && booking.customerId === actor.customerId) return;
    if (actor.providerId && booking.assignedProviderId === actor.providerId) return;
    if (actor.relationshipManagerId) {
      await this.assertCustomer(actor, booking.customerId);
      return;
    }
    throw new AppException("FORBIDDEN", "You do not have access to this request.", 403);
  }
}
