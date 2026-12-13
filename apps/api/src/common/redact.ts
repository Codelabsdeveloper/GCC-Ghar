const HIDDEN = new Set([
  "password",
  "passwordHash",
  "currentPassword",
  "nextPassword",
  "otp",
  "code",
  "refreshToken",
  "accessToken",
  "medicalInfo",
  "bankAccountNumber",
  "mfaSecretEncrypted",
  "bankAccountEncrypted",
  "authorization",
  "FIREBASE_PRIVATE_KEY",
]);

export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => redact(item));
  if (!value || typeof value !== "object") return value;
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    output[key] = HIDDEN.has(key) ? "[redacted]" : redact(item);
  }
  return output;
}
