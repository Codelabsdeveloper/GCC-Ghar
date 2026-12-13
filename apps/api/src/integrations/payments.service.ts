import { createHmac, timingSafeEqual } from "crypto";
import { Injectable } from "@nestjs/common";
import { toMinor } from "@apniva/shared";
import { env, integrationStatus } from "../config/env";
import { AppException } from "../common/http";

@Injectable()
export class PaymentsGateway {
  status() {
    return {
      razorpay: integrationStatus().razorpay,
      international: integrationStatus().internationalPayments,
      manual: true,
    };
  }

  async razorpayOrder(amount: string, currency: string, receipt: string) {
    if (!integrationStatus().razorpay) {
      throw new AppException("INTEGRATION_NOT_CONFIGURED", "Razorpay is not configured.", 503);
    }
    const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
      body: JSON.stringify({ amount: toMinor(amount), currency, receipt, payment_capture: 1 }),
    });
    const payload = (await response.json().catch(() => ({}))) as { id?: string; error?: { description?: string } };
    if (!response.ok || !payload.id) {
      throw new AppException("PAYMENT_FAILED", payload.error?.description || "Razorpay could not create the order.", 502);
    }
    return { orderId: payload.id, keyId: env.RAZORPAY_KEY_ID };
  }

  verifyRazorpaySignature(rawBody: Buffer, signature: string) {
    if (!env.RAZORPAY_WEBHOOK_SECRET || !signature) return false;
    const expected = createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest("hex");
    const left = Buffer.from(expected);
    const right = Buffer.from(signature);
    return left.length === right.length && timingSafeEqual(left, right);
  }

  async internationalOrder(amount: string, currency: string, receipt: string) {
    if (!integrationStatus().internationalPayments) {
      throw new AppException("INTEGRATION_NOT_CONFIGURED", "The international payment gateway is not configured.", 503);
    }
    const response = await fetch(env.INTL_PAYMENT_API_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.INTL_PAYMENT_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ amount, currency, receipt }),
    });
    const payload = (await response.json().catch(() => ({}))) as { id?: string };
    if (!response.ok || !payload.id) {
      throw new AppException("PAYMENT_FAILED", "The international gateway did not create a payment.", 502);
    }
    return { orderId: payload.id };
  }
}
