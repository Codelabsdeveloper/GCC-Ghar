import { Injectable } from "@nestjs/common";
import { NotificationChannel, Prisma } from "@prisma/client";
import { channelsForEvent, renderTemplate, type NotificationPrefs } from "@apniva/shared";
import { env } from "../../config/env";
import { ChannelsService } from "../../integrations/channels.service";
import { PrismaService } from "../../prisma/prisma.service";
import type { Actor } from "../../common/actor";
import { AppException } from "../../common/http";

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly channels: ChannelsService,
  ) {}

  async notify(input: {
    userId: string;
    event: string;
    vars?: Record<string, string>;
    title?: string;
  }) {
    const user = await this.prisma.user.findUnique({
      where: { id: input.userId },
      include: { notificationPreference: true, deviceTokens: true },
    });
    if (!user || user.deletedAt) return;
    const prefs = this.prefs(user.notificationPreference);
    const selected = channelsForEvent(input.event, prefs);
    const vars = { brand: env.BRAND_NAME, name: user.displayName, ...(input.vars || {}) };
    let notificationId: string | null = null;
    if (selected.includes("IN_APP")) {
      const template = await this.template(input.event, "IN_APP");
      const created = await this.prisma.notification.create({
        data: {
          userId: user.id,
          event: input.event,
          title: input.title || template?.subject || "Update",
          body: template ? renderTemplate(template.body, vars, false) : input.title || "You have an update.",
          data: { event: input.event } as Prisma.InputJsonValue,
        },
      });
      notificationId = created.id;
    }
    for (const channel of selected.filter((item) => item !== "IN_APP")) {
      const template = await this.template(input.event, channel);
      const destination = channel === "EMAIL" ? user.email : user.phone;
      if (!template || (channel !== "PUSH" && !destination)) {
        await this.delivery(user.id, notificationId, channel, "SKIPPED_UNCONFIGURED", "Missing template or destination.");
        continue;
      }
      const body = renderTemplate(template.body, vars, channel === "EMAIL");
      const status = this.channels.status();
      const configured =
        (channel === "EMAIL" && status.email) ||
        (channel === "SMS" && status.sms) ||
        (channel === "WHATSAPP" && status.whatsapp) ||
        (channel === "PUSH" && status.push);
      if (!configured) {
        await this.delivery(user.id, notificationId, channel, "SKIPPED_UNCONFIGURED", "Channel is not configured.");
        continue;
      }
      try {
        if (channel === "PUSH") {
          for (const device of user.deviceTokens) {
            const sent = await this.channels.send("PUSH", { to: device.token, subject: template.subject, body }, device.token);
            await this.delivery(user.id, notificationId, channel, "SENT", null, sent.provider, sent.providerRef);
          }
          if (!user.deviceTokens.length) {
            await this.delivery(user.id, notificationId, channel, "SKIPPED_UNCONFIGURED", "No device token.");
          }
          continue;
        }
        const sent = await this.channels.send(channel, { to: destination!, subject: template.subject, body });
        await this.delivery(user.id, notificationId, channel, "SENT", null, sent.provider, sent.providerRef);
      } catch (error) {
        await this.delivery(user.id, notificationId, channel, "FAILED", error instanceof Error ? error.message : "Delivery failed.");
      }
    }
  }

  async list(actor: Actor, unreadOnly = false) {
    const items = await this.prisma.notification.findMany({
      where: { userId: actor.userId, ...(unreadOnly ? { readAt: null } : {}) },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    const unread = await this.prisma.notification.count({ where: { userId: actor.userId, readAt: null } });
    return { items, unread };
  }

  async read(actor: Actor, id: string) {
    const item = await this.prisma.notification.findFirst({ where: { id, userId: actor.userId } });
    if (!item) throw new AppException("NOT_FOUND", "That notification was not found.", 404);
    return this.prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
  }

  async readAll(actor: Actor) {
    await this.prisma.notification.updateMany({ where: { userId: actor.userId, readAt: null }, data: { readAt: new Date() } });
    return { ok: true };
  }

  async preferences(actor: Actor) {
    const row = await this.prisma.notificationPreference.findUnique({ where: { userId: actor.userId } });
    return this.prefs(row);
  }

  async updatePreferences(actor: Actor, input: NotificationPrefs) {
    return this.prisma.notificationPreference.upsert({
      where: { userId: actor.userId },
      update: { ...input, disabledEvents: input.disabledEvents },
      create: { userId: actor.userId, ...input, disabledEvents: input.disabledEvents },
    });
  }

  async registerDevice(actor: Actor, token: string, platform: string) {
    return this.prisma.devicePushToken.upsert({
      where: { token },
      update: { userId: actor.userId, platform },
      create: { userId: actor.userId, token, platform },
    });
  }

  private prefs(row: {
    emailEnabled: boolean;
    smsEnabled: boolean;
    whatsappEnabled: boolean;
    pushEnabled: boolean;
    inAppEnabled: boolean;
    disabledEvents: Prisma.JsonValue;
  } | null): NotificationPrefs {
    const disabled = Array.isArray(row?.disabledEvents) ? row?.disabledEvents.filter((item): item is string => typeof item === "string") : [];
    return {
      emailEnabled: row?.emailEnabled ?? true,
      smsEnabled: row?.smsEnabled ?? false,
      whatsappEnabled: row?.whatsappEnabled ?? false,
      pushEnabled: row?.pushEnabled ?? false,
      inAppEnabled: row?.inAppEnabled ?? true,
      disabledEvents: disabled,
    };
  }

  private template(event: string, channel: NotificationChannel) {
    return this.prisma.notificationTemplate.findUnique({ where: { event_channel: { event, channel } } });
  }

  private delivery(
    userId: string,
    notificationId: string | null,
    channel: NotificationChannel,
    status: "SENT" | "FAILED" | "SKIPPED_UNCONFIGURED",
    error?: string | null,
    provider?: string,
    providerRef?: string,
  ) {
    return this.prisma.notificationDelivery.create({
      data: { userId, notificationId, channel, status, error: error || null, provider, providerRef },
    });
  }
}
