import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { PrismaService } from "../prisma/prisma.service";
import { NotificationsService } from "../modules/notifications/notifications.service";

@Injectable()
export class MaintenanceService {
  private readonly logger = new Logger(MaintenanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async expireQuotationsAndEscalate() {
    const expired = await this.prisma.quotation.findMany({
      where: { status: "SENT", validUntil: { lt: new Date() } },
      include: { booking: true },
    });
    for (const quotation of expired) {
      await this.prisma.quotation.update({ where: { id: quotation.id }, data: { status: "EXPIRED" } });
      if (quotation.booking.status === "AWAITING_CUSTOMER_APPROVAL") {
        await this.prisma.booking.update({ where: { id: quotation.bookingId }, data: { status: "QUOTATION_PENDING" } });
        await this.prisma.bookingStatusHistory.create({
          data: {
            bookingId: quotation.bookingId,
            fromStatus: "AWAITING_CUSTOMER_APPROVAL",
            toStatus: "QUOTATION_PENDING",
            note: "The quotation expired before it was approved.",
          },
        });
      }
    }

    const setting = await this.prisma.systemSetting.findUnique({ where: { key: "emergency.escalation" } });
    const minutes = setting && typeof setting.value === "object" && setting.value && "acknowledgeWithinMinutes" in setting.value
      ? Number(setting.value.acknowledgeWithinMinutes)
      : NaN;
    if (!Number.isFinite(minutes)) return;
    const cutoff = new Date(Date.now() - minutes * 60 * 1000);
    const stale = await this.prisma.emergencyRequest.findMany({ where: { status: "OPEN", escalatedAt: null, createdAt: { lt: cutoff } } });
    for (const emergency of stale) {
      await this.prisma.emergencyRequest.update({
        where: { id: emergency.id },
        data: { escalatedAt: new Date(), events: { create: { type: "ESCALATED", note: `Not acknowledged within ${minutes} minutes.` } } },
      });
      const customer = await this.prisma.customerProfile.findUnique({ where: { id: emergency.customerId } });
      if (customer) {
        await this.notifications.notify({
          userId: customer.userId,
          event: "EMERGENCY_UPDATED",
          title: "Emergency escalated",
          vars: { reference: emergency.referenceCode, status: "ESCALATED" },
        });
      }
    }
    if (expired.length || stale.length) this.logger.log(`Maintenance updated ${expired.length} quotations and ${stale.length} emergencies.`);
  }

  @Cron("15 2 * * *")
  async renewSubscriptions() {
    const due = await this.prisma.subscription.findMany({
      where: { status: { in: ["ACTIVE", "TRIALING"] }, currentPeriodEnd: { lt: new Date() } },
      include: { plan: true, customer: true },
    });
    for (const subscription of due) {
      if (subscription.cancelAtPeriodEnd) {
        await this.prisma.subscription.update({ where: { id: subscription.id }, data: { status: "EXPIRED" } });
        continue;
      }
      await this.prisma.subscription.update({ where: { id: subscription.id }, data: { status: "PAST_DUE" } });
      const existing = await this.prisma.invoice.findFirst({ where: { subscriptionId: subscription.id, status: "ISSUED" } });
      if (!existing) {
        await this.prisma.invoice.create({
          data: {
            number: `INV-REN-${subscription.id.slice(-6).toUpperCase()}`,
            customerId: subscription.customerId,
            subscriptionId: subscription.id,
            currency: subscription.plan.currency,
            subtotal: subscription.plan.price,
            taxAmount: 0,
            total: subscription.plan.price,
            status: "ISSUED",
            lineItems: [{ description: `${subscription.plan.name} renewal` }],
          },
        });
        await this.prisma.payment.create({
          data: {
            customerId: subscription.customerId,
            subscriptionId: subscription.id,
            amount: subscription.plan.price,
            currency: subscription.plan.currency,
            purpose: "SUBSCRIPTION",
            status: "PENDING",
            provider: "MANUAL",
          },
        });
      }
      await this.notifications.notify({
        userId: subscription.customer.userId,
        event: "SUBSCRIPTION_RENEWAL",
        title: "Plan renewal",
        vars: { plan: subscription.plan.name, amount: `${subscription.plan.currency} ${subscription.plan.price.toFixed(2)}`, name: subscription.customer.fullName },
      });
    }
  }
}
