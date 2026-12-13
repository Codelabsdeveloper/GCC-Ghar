import { Injectable, Logger } from "@nestjs/common";
import { GoogleAuth } from "google-auth-library";
import nodemailer from "nodemailer";
import { env, integrationStatus } from "../config/env";

export type OutboundMessage = {
  to: string;
  subject?: string | null;
  body: string;
};

@Injectable()
export class ChannelsService {
  private readonly logger = new Logger(ChannelsService.name);

  status() {
    return integrationStatus();
  }

  async send(channel: "EMAIL" | "SMS" | "WHATSAPP" | "PUSH", message: OutboundMessage, pushToken?: string) {
    if (channel === "EMAIL") return this.email(message);
    if (channel === "SMS") return this.sms(message);
    if (channel === "WHATSAPP") return this.whatsapp(message);
    return this.push(message, pushToken);
  }

  private async email(message: OutboundMessage) {
    if (!integrationStatus().email) {
      throw new Error("Email is not configured.");
    }
    const transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
    const sent = await transport.sendMail({
      from: env.SMTP_FROM,
      to: message.to,
      subject: message.subject || env.BRAND_NAME,
      text: message.body,
    });
    return { provider: "smtp", providerRef: sent.messageId };
  }

  private async sms(message: OutboundMessage) {
    if (!integrationStatus().sms) throw new Error("SMS is not configured.");
    const response = await fetch(env.SMS_HTTP_ENDPOINT, {
      method: "POST",
      headers: { Authorization: env.SMS_HTTP_AUTH, "Content-Type": "application/json" },
      body: JSON.stringify({ to: message.to, message: message.body }),
    });
    if (!response.ok) throw new Error(`SMS provider returned ${response.status}.`);
    return { provider: "sms-http", providerRef: response.headers.get("x-message-id") || undefined };
  }

  private async whatsapp(message: OutboundMessage) {
    if (!integrationStatus().whatsapp) throw new Error("WhatsApp is not configured.");
    const response = await fetch(`https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: message.to.replace("+", ""),
        type: "text",
        text: { body: message.body },
      }),
    });
    const payload = (await response.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string } };
    if (!response.ok) throw new Error(payload.error?.message || "WhatsApp did not accept the message.");
    return { provider: "whatsapp", providerRef: payload.messages?.[0]?.id };
  }

  private async push(message: OutboundMessage, token?: string) {
    if (!integrationStatus().push || !token) throw new Error("Push notifications are not configured.");
    const auth = new GoogleAuth({
      credentials: {
        client_email: env.FIREBASE_CLIENT_EMAIL,
        private_key: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      },
      scopes: ["https://www.googleapis.com/auth/firebase.messaging"],
    });
    const client = await auth.getClient();
    const access = await client.getAccessToken();
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${access.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: { token, notification: { title: message.subject || env.BRAND_NAME, body: message.body } },
      }),
    });
    if (!response.ok) {
      this.logger.warn("Push delivery was rejected.");
      throw new Error("Push delivery failed.");
    }
    const payload = (await response.json()) as { name?: string };
    return { provider: "fcm", providerRef: payload.name };
  }
}
