import { z } from "zod";
import { BOOKING_STATUSES } from "./booking";

export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(72, "Use at most 72 characters.")
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/[0-9]/, "Include at least one number.");

export const e164Schema = z
  .string()
  .regex(/^\+[1-9]\d{7,14}$/, "Enter a mobile number with country code, for example +971501234567.");

export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.");
export const timeSchema = z.string().regex(/^\d{2}:\d{2}$/, "Choose a valid time.");

const personName = z.string().trim().min(2, "Enter the full name.").max(120);
const countryCode = z.string().trim().length(2).toUpperCase();
const currencyCode = z.string().trim().length(3).toUpperCase();

export const registerCustomerSchema = z.object({
  accountType: z.literal("CUSTOMER"),
  fullName: personName,
  email: z.string().trim().email("Enter a valid email address.").max(180),
  phone: e164Schema,
  password: passwordSchema,
  countryOfResidence: countryCode,
  cityOfResidence: z.string().trim().min(2).max(80),
  homeCity: z.string().trim().min(2).max(80),
  preferredLanguage: z.string().trim().min(2).max(10).default("en"),
  preferredCurrency: currencyCode.default("INR"),
  timezone: z.string().trim().min(3).max(80).default("Asia/Kolkata"),
});

export const registerProviderSchema = z.object({
  accountType: z.literal("PROVIDER"),
  fullName: personName,
  email: z.string().trim().email("Enter a valid email address.").max(180),
  phone: e164Schema,
  password: passwordSchema,
  businessName: z.string().trim().min(2).max(160),
  operatingCityIds: z.array(z.string().min(1)).min(1, "Choose at least one operating city."),
  serviceIds: z.array(z.string().min(1)).min(1, "Choose at least one service."),
  timezone: z.string().trim().min(3).max(80).default("Asia/Kolkata"),
  preferredLanguage: z.string().trim().min(2).max(10).default("en"),
});

export const registerSchema = z.discriminatedUnion("accountType", [registerCustomerSchema, registerProviderSchema]);

export const loginSchema = z.object({
  identifier: z.string().trim().min(3).max(180),
  password: z.string().min(1).max(72),
});

export const otpRequestSchema = z.object({
  target: z.string().trim().min(3).max(180),
  channel: z.enum(["EMAIL", "SMS"]),
  purpose: z.enum(["REGISTER", "LOGIN", "RESET", "VERIFY"]),
});

export const otpVerifySchema = z.object({
  target: z.string().trim().min(3).max(180),
  purpose: z.enum(["REGISTER", "LOGIN", "RESET", "VERIFY"]),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code."),
});

export const passwordResetSchema = z.object({
  target: z.string().trim().min(3).max(180),
  code: z.string().regex(/^\d{6}$/),
  password: passwordSchema,
});

export const mfaSchema = z.object({
  mfaToken: z.string().min(20),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit authenticator code."),
});

export const onboardingSchema = z.object({
  fullName: personName,
  phone: e164Schema.optional(),
  countryOfResidence: countryCode,
  cityOfResidence: z.string().trim().min(2).max(80),
  homeCity: z.string().trim().min(2).max(80),
  preferredLanguage: z.string().trim().min(2).max(10),
  preferredCurrency: currencyCode,
  timezone: z.string().trim().min(3).max(80),
});

const contactSchema = z.object({
  name: personName,
  phone: e164Schema,
  relationship: z.string().trim().min(2).max(60),
});

export const medicalInfoSchema = z.object({
  conditions: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  allergies: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  medications: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        dosage: z.string().trim().max(80).optional(),
        schedule: z.string().trim().max(80).optional(),
      }),
    )
    .max(40)
    .optional(),
  notes: z.string().trim().max(2000).optional(),
  bloodGroup: z.string().trim().max(8).optional(),
});

export const familySchema = z.object({
  fullName: personName,
  relationship: z.enum(["PARENT", "SPOUSE", "CHILD", "SIBLING", "RELATIVE", "OTHER"]),
  dateOfBirth: isoDateSchema.optional().nullable(),
  phone: e164Schema.optional().nullable(),
  email: z.string().trim().email().max(180).optional().nullable(),
  addressLine: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  state: z.string().trim().max(80).optional().nullable(),
  postalCode: z.string().trim().max(16).optional().nullable(),
  emergencyContacts: z.array(contactSchema).max(5).default([]),
  preferredHospital: z.string().trim().max(160).optional().nullable(),
  doctorName: z.string().trim().max(120).optional().nullable(),
  doctorPhone: e164Schema.optional().nullable(),
  doctorSpecialty: z.string().trim().max(80).optional().nullable(),
  medicalInfo: medicalInfoSchema.optional().nullable(),
  medicalConsent: z.boolean().default(false),
  assistancePreferences: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  accessibilityRequirements: z.string().trim().max(1000).optional().nullable(),
  propertyId: z.string().min(1).optional().nullable(),
});

export const propertySchema = z.object({
  name: z.string().trim().min(2).max(120),
  type: z.enum(["HOUSE", "APARTMENT", "VILLA", "INDEPENDENT_FLOOR", "OFFICE", "SHOP", "LAND", "OTHER"]),
  ownershipType: z.enum(["OWNED", "RENTED_OUT", "FAMILY_OWNED", "LEASED", "INVESTMENT"]),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(3).max(16),
  countryCode: countryCode.default("IN"),
  latitude: z.number().gte(-90).lte(90).optional().nullable(),
  longitude: z.number().gte(-180).lte(180).optional().nullable(),
  rooms: z.number().int().min(0).max(100).optional().nullable(),
  accessInstructions: z.string().trim().max(2000).optional().nullable(),
  emergencyContacts: z.array(contactSchema).max(5).default([]),
  notes: z.string().trim().max(2000).optional().nullable(),
  coordinatorId: z.string().min(1).optional().nullable(),
});

export const addressSnapshotSchema = z.object({
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(3).max(16),
  countryCode: countryCode.default("IN"),
  latitude: z.number().gte(-90).lte(90).optional(),
  longitude: z.number().gte(-180).lte(180).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  nextPassword: passwordSchema,
});

export const bookingCreateSchema = z
  .object({
    customerId: z.string().min(1).optional(),
    serviceId: z.string().min(1),
    propertyId: z.string().min(1).optional().nullable(),
    familyMemberId: z.string().min(1).optional().nullable(),
    serviceAddress: addressSnapshotSchema.optional().nullable(),
    description: z.string().trim().min(10, "Describe what you need in a sentence or two.").max(4000),
    preferredDate: isoDateSchema.optional().nullable(),
    timeWindow: z.enum(["MORNING", "AFTERNOON", "EVENING"]).optional().nullable(),
    priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
    scheduleType: z.enum(["ONE_TIME", "RECURRING", "SCHEDULED", "URGENT", "CUSTOM"]).default("ONE_TIME"),
    recurrenceRule: z
      .object({
        frequency: z.enum(["WEEKLY", "MONTHLY"]),
        interval: z.number().int().min(1).max(12).default(1),
        until: isoDateSchema.optional(),
      })
      .optional()
      .nullable(),
    details: z.record(z.unknown()).optional(),
  })
  .refine((value) => Boolean(value.propertyId || value.serviceAddress), {
    message: "Choose a property or enter the service address.",
    path: ["propertyId"],
  });

export const transitionSchema = z.object({
  to: z.enum(BOOKING_STATUSES),
  note: z.string().trim().max(1000).optional(),
  providerId: z.string().min(1).optional(),
  scheduledDate: isoDateSchema.optional(),
  scheduledTime: timeSchema.optional(),
  report: z.string().trim().max(4000).optional(),
});

export const quotationSchema = z.object({
  notes: z.string().trim().max(2000).optional(),
  validDays: z.number().int().min(1).max(60).default(7),
  lines: z
    .array(
      z.object({
        description: z.string().trim().min(2).max(240),
        quantity: z.number().int().min(1).max(100),
        unitPrice: z.string().regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount."),
      }),
    )
    .min(1),
});

export const quotationDecisionSchema = z.object({
  note: z.string().trim().max(1000).optional(),
});

export const assignProviderSchema = z.object({
  providerId: z.string().min(1),
});

export const assignCoordinatorSchema = z.object({
  relationshipManagerId: z.string().min(1),
});

export const providerDecisionSchema = z.object({
  scheduledDate: isoDateSchema,
  scheduledTime: timeSchema,
  note: z.string().trim().max(1000).optional(),
});

export const providerRejectSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

export const completionSchema = z.object({
  report: z.string().trim().min(10).max(4000),
});

export const visitCreateSchema = z.object({
  customerId: z.string().min(1),
  familyMemberId: z.string().min(1).optional().nullable(),
  propertyId: z.string().min(1).optional().nullable(),
  bookingId: z.string().min(1).optional().nullable(),
  assigneeId: z.string().min(1),
  date: isoDateSchema,
  time: timeSchema,
  checklist: z.array(z.string().trim().min(2).max(160)).min(1).max(20),
  countsAgainstPlan: z.boolean().default(true),
});

export const visitCheckSchema = z.object({
  gpsConsent: z.boolean().default(false),
  latitude: z.number().gte(-90).lte(90).optional().nullable(),
  longitude: z.number().gte(-180).lte(180).optional().nullable(),
});

export const visitReportSchema = z.object({
  observations: z.string().trim().min(5).max(4000),
  customerSummary: z.string().trim().min(5).max(4000),
  followUpActions: z.string().trim().max(2000).optional(),
  checklist: z.array(z.object({ id: z.string().min(1), checked: z.boolean(), note: z.string().max(300).optional() })),
});

export const emergencySchema = z.object({
  customerId: z.string().min(1).optional(),
  category: z.enum(["MEDICAL", "HOME_SECURITY", "PROPERTY", "ELECTRICAL_PLUMBING", "PARENT_ASSISTANCE", "OTHER"]),
  description: z.string().trim().min(10).max(2000),
  propertyId: z.string().min(1).optional().nullable(),
  familyMemberId: z.string().min(1).optional().nullable(),
  location: addressSnapshotSchema.optional().nullable(),
  disclaimerAcknowledged: z.literal(true, {
    errorMap: () => ({ message: "Please acknowledge that this does not replace public emergency services." }),
  }),
});

export const emergencyUpdateSchema = z.object({
  status: z.enum(["ACKNOWLEDGED", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"]),
  note: z.string().trim().min(2).max(2000),
  assigneeId: z.string().min(1).optional(),
});

export const providerProfileSchema = z.object({
  businessName: z.string().trim().min(2).max(160),
  bio: z.string().trim().max(2000).optional().nullable(),
  bankHolderName: z.string().trim().max(120).optional().nullable(),
  bankIfsc: z
    .string()
    .trim()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/i, "Enter a valid IFSC code.")
    .optional()
    .nullable(),
  bankAccountNumber: z.string().trim().regex(/^\d{8,18}$/, "Enter the account number.").optional().nullable(),
  operatingCityIds: z.array(z.string().min(1)).min(1),
  serviceIds: z.array(z.string().min(1)).min(1),
});

export const subscriptionActionSchema = z.object({
  planId: z.string().min(1),
});

export const supportTicketSchema = z.object({
  subject: z.string().trim().min(4).max(160),
  description: z.string().trim().min(10).max(4000),
  priority: z.enum(["LOW", "NORMAL", "HIGH"]).default("NORMAL"),
});

export const supportMessageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
});

export const officeRequestSchema = z.object({
  customerId: z.string().min(1).optional(),
  city: z.string().trim().min(2).max(80),
  locality: z.string().trim().min(2).max(120),
  sizeSqft: z.number().int().min(50).max(100000).optional().nullable(),
  employeeCount: z.number().int().min(1).max(5000).optional().nullable(),
  monthlyBudget: z.string().regex(/^\d+(\.\d{1,2})?$/).optional().nullable(),
  currency: currencyCode.default("INR"),
  facilities: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  internetRequirements: z.string().trim().max(1000).optional().nullable(),
  furnitureRequirements: z.string().trim().max(1000).optional().nullable(),
  itRequirements: z.string().trim().max(1000).optional().nullable(),
  interiorRequirements: z.string().trim().max(1000).optional().nullable(),
  expectedSetupDate: isoDateSchema.optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const careRequestSchema = z.object({
  customerId: z.string().min(1).optional(),
  familyMemberId: z.string().min(1).optional().nullable(),
  type: z.enum(["DOCTOR_APPOINTMENT", "HOSPITAL", "DIAGNOSTIC", "HOME_HEALTHCARE", "EQUIPMENT", "ADMISSION", "AMBULANCE", "DOCUMENTS"]),
  description: z.string().trim().min(10).max(4000),
  preferredProviderName: z.string().trim().max(160).optional().nullable(),
  date: isoDateSchema.optional().nullable(),
  time: timeSchema.optional().nullable(),
  location: z.string().trim().max(240).optional().nullable(),
});

export const tenantSchema = z.object({
  propertyId: z.string().min(1),
  fullName: personName,
  phone: e164Schema.optional().nullable(),
  email: z.string().trim().email().optional().nullable(),
  leaseStart: isoDateSchema,
  leaseEnd: isoDateSchema.optional().nullable(),
  rentAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  currency: currencyCode.default("INR"),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const rentRecordSchema = z.object({
  tenantId: z.string().min(1),
  periodLabel: z.string().trim().min(3).max(40),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  currency: currencyCode.default("INR"),
  notes: z.string().trim().max(1000).optional(),
});

export const rentDecisionSchema = z.object({
  status: z.enum(["EXPECTED", "COORDINATED", "RECEIVED", "OVERDUE"]),
  notes: z.string().trim().max(1000).optional(),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).optional(),
});

export const preferenceSchema = z.object({
  emailEnabled: z.boolean(),
  smsEnabled: z.boolean(),
  whatsappEnabled: z.boolean(),
  pushEnabled: z.boolean(),
  inAppEnabled: z.boolean(),
  disabledEvents: z.array(z.string().trim().min(2).max(60)).max(40),
});

export const staffUserSchema = z.object({
  displayName: personName,
  email: z.string().trim().email(),
  phone: e164Schema,
  password: passwordSchema,
  role: z.enum(["RELATIONSHIP_MANAGER", "OPERATIONS", "ADMIN", "PROVIDER"]),
  cities: z.array(z.string().min(1)).optional(),
});

export const planSchema = z.object({
  code: z.string().trim().min(2).max(40).regex(/^[A-Z0-9_]+$/),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(2).max(500),
  price: z.string().regex(/^\d+(\.\d{1,2})?$/),
  currency: currencyCode,
  billingFrequency: z.enum(["MONTHLY", "QUARTERLY", "YEARLY"]),
  visitLimit: z.number().int().min(0).max(1000).optional().nullable(),
  benefits: z.array(z.string().trim().min(2).max(180)).min(1).max(20),
  additionalChargeNote: z.string().trim().min(10).max(500),
  trialDays: z.number().int().min(0).max(90).default(0),
  isActive: z.boolean().default(true),
  isPublic: z.boolean().default(true),
  serviceIds: z.array(z.string().min(1)).default([]),
});

export const serviceWriteSchema = z.object({
  categoryId: z.string().min(1),
  code: z.string().trim().min(2).max(80),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(2000),
  pricingType: z.enum(["FIXED", "QUOTE", "HOURLY"]),
  basePrice: z.string().regex(/^\d+(\.\d{1,2})?$/).optional().nullable(),
  currency: currencyCode.default("INR"),
  isRecurringAllowed: z.boolean().default(false),
  requiresQuotation: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export const categoryWriteSchema = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(400).optional(),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
});

export const manualPaymentSchema = z.object({
  reference: z.string().trim().min(3).max(80),
  note: z.string().trim().max(500).optional(),
});

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  status: z.string().trim().max(60).optional(),
  sort: z.enum(["createdAt", "updatedAt", "preferredDate", "name"]).optional(),
  dir: z.enum(["asc", "desc"]).default("desc"),
});

export const pushTokenSchema = z.object({
  token: z.string().trim().min(10).max(512),
  platform: z.enum(["WEB", "IOS", "ANDROID"]),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type BookingCreateInput = z.infer<typeof bookingCreateSchema>;
export type FamilyInput = z.infer<typeof familySchema>;
export type PropertyInput = z.infer<typeof propertySchema>;
