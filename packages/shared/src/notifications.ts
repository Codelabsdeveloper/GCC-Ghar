export const NOTIFICATION_CHANNELS = ["IN_APP", "EMAIL", "SMS", "WHATSAPP", "PUSH"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const ESSENTIAL_EVENTS = [
  "OTP",
  "EMERGENCY_RAISED",
  "EMERGENCY_UPDATED",
  "PASSWORD_RESET",
] as const;

export type NotificationPrefs = {
  emailEnabled: boolean;
  smsEnabled: boolean;
  whatsappEnabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  disabledEvents: string[];
};

export function channelsForEvent(event: string, prefs: NotificationPrefs): NotificationChannel[] {
  const essential = (ESSENTIAL_EVENTS as readonly string[]).includes(event);
  const muted = !essential && prefs.disabledEvents.includes(event);
  if (muted) return [];
  const channels: NotificationChannel[] = [];
  if (prefs.inAppEnabled || essential) channels.push("IN_APP");
  if (prefs.emailEnabled) channels.push("EMAIL");
  if (prefs.smsEnabled) channels.push("SMS");
  if (prefs.whatsappEnabled) channels.push("WHATSAPP");
  if (prefs.pushEnabled) channels.push("PUSH");
  return channels;
}

export const DEFAULT_TEMPLATES: { event: string; channel: NotificationChannel; subject: string | null; body: string }[] = [
  { event: "WELCOME", channel: "EMAIL", subject: "Welcome to {{brand}}", body: "Hello {{name}}, your {{brand}} account is ready. Wherever you are, we can help look after home." },
  { event: "WELCOME", channel: "IN_APP", subject: "Welcome", body: "Your account is ready. Add a home or a parent profile to get started." },
  { event: "BOOKING_CREATED", channel: "IN_APP", subject: null, body: "Request {{reference}} for {{service}} has been submitted." },
  { event: "BOOKING_CREATED", channel: "EMAIL", subject: "Request {{reference}} received", body: "Hello {{name}}, we have received {{reference}} for {{service}}. Your relationship manager will review it." },
  { event: "QUOTATION_READY", channel: "IN_APP", subject: null, body: "A quotation of {{amount}} is ready for {{reference}}." },
  { event: "QUOTATION_READY", channel: "EMAIL", subject: "Quotation ready for {{reference}}", body: "Hello {{name}}, please review the quotation of {{amount}} for {{reference}}." },
  { event: "PROVIDER_ASSIGNED", channel: "IN_APP", subject: null, body: "{{provider}} has been assigned to {{reference}}." },
  { event: "PROVIDER_ASSIGNED", channel: "EMAIL", subject: "A provider is assigned to {{reference}}", body: "Hello {{name}}, {{provider}} will handle {{reference}}." },
  { event: "SERVICE_SCHEDULED", channel: "IN_APP", subject: null, body: "{{reference}} is scheduled for {{when}}." },
  { event: "PROVIDER_CHECKED_IN", channel: "IN_APP", subject: null, body: "{{provider}} checked in for {{reference}}." },
  { event: "COMPLETION_READY", channel: "IN_APP", subject: null, body: "{{reference}} is finished and waiting for your confirmation." },
  { event: "COMPLETION_READY", channel: "EMAIL", subject: "Please confirm {{reference}}", body: "Hello {{name}}, {{reference}} is ready for your confirmation." },
  { event: "BOOKING_COMPLETED", channel: "IN_APP", subject: null, body: "{{reference}} is complete." },
  { event: "PAYMENT_RECEIVED", channel: "IN_APP", subject: null, body: "We received {{amount}} for {{reference}}." },
  { event: "PAYMENT_RECEIVED", channel: "EMAIL", subject: "Payment received", body: "Hello {{name}}, we received {{amount}} for {{reference}}." },
  { event: "PAYMENT_PENDING", channel: "IN_APP", subject: null, body: "{{amount}} is due for {{reference}}." },
  { event: "SUBSCRIPTION_RENEWAL", channel: "EMAIL", subject: "Your {{plan}} plan is ready to renew", body: "Hello {{name}}, a renewal invoice of {{amount}} is ready for {{plan}}." },
  { event: "SUBSCRIPTION_RENEWAL", channel: "IN_APP", subject: null, body: "Your {{plan}} plan has a renewal invoice of {{amount}}." },
  { event: "EMERGENCY_RAISED", channel: "IN_APP", subject: null, body: "Emergency {{reference}} ({{category}}) is open." },
  { event: "EMERGENCY_RAISED", channel: "EMAIL", subject: "Emergency {{reference}} opened", body: "Emergency {{reference}} ({{category}}) needs attention. This is not a public emergency-service dispatch." },
  { event: "EMERGENCY_RAISED", channel: "SMS", subject: null, body: "{{brand}} emergency {{reference}}: {{category}}. This does not replace local emergency services." },
  { event: "EMERGENCY_UPDATED", channel: "IN_APP", subject: null, body: "Emergency {{reference}} is now {{status}}." },
  { event: "VISIT_SCHEDULED", channel: "IN_APP", subject: null, body: "A visit is scheduled for {{when}}." },
  { event: "VISIT_COMPLETED", channel: "IN_APP", subject: null, body: "A visit report is ready for {{name}}." },
  { event: "VISIT_COMPLETED", channel: "EMAIL", subject: "Visit report ready", body: "Hello {{name}}, a new visit report is available in your account." },
  { event: "TICKET_UPDATED", channel: "IN_APP", subject: null, body: "Support ticket {{reference}} is now {{status}}." },
  { event: "PROVIDER_VERIFIED", channel: "EMAIL", subject: "Your provider profile is verified", body: "Hello {{name}}, you can now receive customer assignments." },
  { event: "PROVIDER_VERIFIED", channel: "IN_APP", subject: null, body: "Your profile is verified. You can accept assignments." },
  { event: "OTP", channel: "EMAIL", subject: "Your {{brand}} verification code", body: "Your verification code is {{code}}. It expires in 10 minutes. If you did not request it, ignore this email." },
  { event: "OTP", channel: "SMS", subject: null, body: "{{brand}} code: {{code}}. It expires in 10 minutes." },
];
