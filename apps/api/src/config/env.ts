import { existsSync, readFileSync } from "fs";
import { resolve } from "path";
import { z } from "zod";

function loadDotEnv(file: string) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadDotEnv(resolve(process.cwd(), ".env"));
loadDotEnv(resolve(process.cwd(), "../../.env"));

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().default(4000),
  WEB_ORIGIN: z.string().default("http://localhost:3000"),
  API_PUBLIC_URL: z.string().default("http://localhost:4000"),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_TTL: z.string().default("15m"),
  JWT_REFRESH_TTL: z.string().default("30d"),
  OTP_PEPPER: z.string().min(16),
  OTP_DEV_EXPOSE: z.string().optional().default("false"),
  ENCRYPTION_KEY: z.string().optional().default(""),
  BCRYPT_ROUNDS: z.coerce.number().min(10).max(14).default(12),
  STORAGE_DRIVER: z.string().default("local"),
  STORAGE_LOCAL_PATH: z.string().default("uploads"),
  S3_ENDPOINT: z.string().optional().default(""),
  S3_REGION: z.string().optional().default(""),
  S3_BUCKET: z.string().optional().default(""),
  S3_ACCESS_KEY: z.string().optional().default(""),
  S3_SECRET_KEY: z.string().optional().default(""),
  RAZORPAY_KEY_ID: z.string().optional().default(""),
  RAZORPAY_KEY_SECRET: z.string().optional().default(""),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(""),
  INTL_PAYMENT_API_KEY: z.string().optional().default(""),
  INTL_PAYMENT_WEBHOOK_SECRET: z.string().optional().default(""),
  INTL_PAYMENT_API_URL: z.string().optional().default(""),
  SMTP_HOST: z.string().optional().default(""),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  SMTP_FROM: z.string().optional().default(""),
  SMS_HTTP_ENDPOINT: z.string().optional().default(""),
  SMS_HTTP_AUTH: z.string().optional().default(""),
  WHATSAPP_TOKEN: z.string().optional().default(""),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(""),
  FIREBASE_PROJECT_ID: z.string().optional().default(""),
  FIREBASE_CLIENT_EMAIL: z.string().optional().default(""),
  FIREBASE_PRIVATE_KEY: z.string().optional().default(""),
  GOOGLE_MAPS_API_KEY: z.string().optional().default(""),
  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),
  GOOGLE_CALLBACK_URL: z.string().optional().default(""),
  BRAND_NAME: z.string().default("APNIVA"),
  BRAND_TAGLINE: z.string().default("Wherever You Are, We're There at Home."),
});

export type Env = z.infer<typeof schema>;

const placeholders = ["replace-with-a-long-random-string", "replace-with-another-long-random-string", "change-me"];

export const env: Env = schema.parse(process.env);

if (env.NODE_ENV === "production") {
  for (const key of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "OTP_PEPPER"] as const) {
    if (env[key].length < 32 || placeholders.some((item) => env[key].includes(item))) {
      throw new Error(`${key} is not strong enough for production.`);
    }
  }
}

export const devExposeOtp = env.NODE_ENV !== "production" && env.OTP_DEV_EXPOSE === "true";

export function integrationStatus() {
  return {
    email: Boolean(env.SMTP_HOST && env.SMTP_FROM),
    sms: Boolean(env.SMS_HTTP_ENDPOINT && env.SMS_HTTP_AUTH),
    whatsapp: Boolean(env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID),
    push: Boolean(env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY),
    razorpay: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
    internationalPayments: Boolean(env.INTL_PAYMENT_API_URL && env.INTL_PAYMENT_API_KEY),
    maps: Boolean(env.GOOGLE_MAPS_API_KEY),
    googleAuth: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_CALLBACK_URL),
    s3: env.STORAGE_DRIVER === "s3" && Boolean(env.S3_BUCKET && env.S3_ACCESS_KEY && env.S3_SECRET_KEY),
    fieldEncryption: env.ENCRYPTION_KEY.length >= 16,
    manualPayments: true,
  };
}
