import { PrismaClient, PricingType } from "@prisma/client";
import { DEFAULT_TEMPLATES, PERMISSIONS, ROLE_DEFINITIONS } from "@apniva/shared";
import bcrypt from "bcrypt";
import { randomBytes } from "crypto";
import { writeFileSync } from "fs";
import { resolve } from "path";

const prisma = new PrismaClient();

const categories: {
  code: string;
  name: string;
  description: string;
  services: {
    code: string;
    name: string;
    description: string;
    pricingType: PricingType;
    basePrice?: string;
    recurring?: boolean;
  }[];
}[] = [
  {
    code: "home",
    name: "Home management",
    description: "Inspections, cleaning, repairs, and upkeep for homes you cannot visit yourself.",
    services: [
      { code: "home.inspection", name: "Home inspection", description: "A coordinator inspects the property and sends a written report with photographs.", pricingType: "QUOTE" },
      { code: "home.cleaning", name: "House cleaning", description: "Scheduled house cleaning. Materials and extra rooms are quoted separately.", pricingType: "FIXED", basePrice: "1499.00", recurring: true },
      { code: "home.plumbing", name: "Plumbing", description: "Leak, blockage, and fitting repairs through a verified plumber.", pricingType: "QUOTE" },
      { code: "home.electrical", name: "Electrical maintenance", description: "Electrical checks and repairs through a licensed electrician.", pricingType: "QUOTE" },
      { code: "home.carpentry", name: "Carpentry", description: "Doors, furniture, and minor woodwork.", pricingType: "QUOTE" },
      { code: "home.painting", name: "Painting", description: "Interior or exterior painting. Paint and labour are itemised in the quotation.", pricingType: "QUOTE" },
      { code: "home.renovation", name: "Renovation", description: "Coordinated renovation with customer approval before work begins.", pricingType: "QUOTE" },
      { code: "home.pest", name: "Pest control", description: "Treatment visit for a standard apartment. Larger homes are requoted.", pricingType: "FIXED", basePrice: "1999.00", recurring: true },
      { code: "home.water_tank", name: "Water tank cleaning", description: "Scheduled cleaning of an overhead or underground tank.", pricingType: "FIXED", basePrice: "2499.00" },
      { code: "home.appliance", name: "Appliance repair", description: "Coordination of a technician for a home appliance. Parts are billed at cost.", pricingType: "QUOTE" },
      { code: "home.utilities", name: "Utility bill assistance", description: "Help paying or clarifying electricity, water, or gas bills. Bill amounts are paid separately.", pricingType: "FIXED", basePrice: "499.00" },
      { code: "home.security", name: "Security inspection", description: "Check of locks, lighting, and access points, with a photo report.", pricingType: "QUOTE" },
    ],
  },
  {
    code: "care",
    name: "Parents and elderly care",
    description: "Visits, errands, and accompaniment. Clinical care is provided only by qualified professionals we coordinate, not by our coordinators.",
    services: [
      { code: "care.wellness", name: "Wellness check-in", description: "A relationship manager visits, completes a checklist, and shares observations. This is not a medical examination.", pricingType: "FIXED", basePrice: "799.00", recurring: true },
      { code: "care.visit", name: "Scheduled parent visit", description: "A longer visit for companionship, errands, and a written update.", pricingType: "FIXED", basePrice: "1499.00", recurring: true },
      { code: "care.medicine", name: "Medicine pickup", description: "Pickup of an existing prescription from a pharmacy the family names. We do not prescribe.", pricingType: "FIXED", basePrice: "349.00" },
      { code: "care.doctor_escort", name: "Doctor visit accompaniment", description: "Someone accompanies your parent to an appointment and shares the visit notes you ask for.", pricingType: "QUOTE" },
      { code: "care.hospital", name: "Hospital visit assistance", description: "Coordination of transport and accompaniment for a hospital visit.", pricingType: "QUOTE" },
      { code: "care.grocery", name: "Grocery assistance", description: "A grocery run for parents. Goods are billed at the store receipt.", pricingType: "FIXED", basePrice: "399.00", recurring: true },
      { code: "care.transport", name: "Transportation coordination", description: "Arrange a local cab or driver. The fare is billed separately.", pricingType: "QUOTE" },
      { code: "care.companionship", name: "Companionship", description: "Time at home with a parent: a walk, a meal, or company. Not nursing care.", pricingType: "FIXED", basePrice: "999.00", recurring: true },
      { code: "care.safety", name: "Home safety check", description: "Look for fall risks, lighting, and emergency-contact gaps, then send a report.", pricingType: "QUOTE" },
    ],
  },
  {
    code: "office",
    name: "Office and business setup",
    description: "Search, setup, and running support for a small office in India.",
    services: [
      { code: "office.setup", name: "Office setup", description: "End-to-end coordination of a small office. Rent, deposits, and vendors are quoted separately.", pricingType: "QUOTE" },
      { code: "office.search", name: "Office search", description: "Shortlist spaces and arrange site inspections.", pricingType: "QUOTE" },
      { code: "office.furnish", name: "Furniture and interior", description: "Coordinate furniture and interior vendors after you approve the quotation.", pricingType: "QUOTE" },
      { code: "office.utilities", name: "Internet and electricity", description: "Coordinate new connections. Utility deposits are paid to the provider.", pricingType: "QUOTE" },
      { code: "office.hiring", name: "Recruitment coordination", description: "Coordinate with a recruitment partner. We do not employ your staff.", pricingType: "QUOTE" },
      { code: "office.registration", name: "Business registration referral", description: "Introduce a qualified professional for registrations. Their fee is separate.", pricingType: "QUOTE" },
    ],
  },
  {
    code: "property",
    name: "Property and rentals",
    description: "Tenant coordination, inspections, and introductions for purchase, sale, and documentation.",
    services: [
      { code: "property.buy", name: "Purchase assistance", description: "Coordinate site visits and paperwork. Legal advice comes from a lawyer you appoint.", pricingType: "QUOTE" },
      { code: "property.sell", name: "Sale assistance", description: "Coordinate photography, visits, and documentation for a sale.", pricingType: "QUOTE" },
      { code: "property.tenant", name: "Tenant coordination", description: "Help manage a tenant relationship and property condition.", pricingType: "QUOTE", recurring: true },
      { code: "property.rent", name: "Rent collection coordination", description: "Follow up on rent and record what the tenant reports. Funds are not held unless a payment is explicitly recorded.", pricingType: "QUOTE", recurring: true },
      { code: "property.inspect", name: "Property inspection", description: "A documented inspection with photographs.", pricingType: "QUOTE" },
      { code: "property.construction", name: "Construction supervision", description: "Periodic site supervision and photo reports. Not a structural engineer's certification.", pricingType: "QUOTE", recurring: true },
      { code: "property.docs", name: "Documentation coordination", description: "Collect and deliver papers, and introduce a professional where legal advice is needed.", pricingType: "QUOTE" },
    ],
  },
  {
    code: "daily",
    name: "Daily household assistance",
    description: "Errands and household help, one visit or on a schedule.",
    services: [
      { code: "daily.grocery", name: "Grocery coordination", description: "Buy an approved list. Goods are billed on the receipt.", pricingType: "FIXED", basePrice: "299.00" },
      { code: "daily.essentials", name: "Household essentials", description: "Pickup of household supplies you approve.", pricingType: "FIXED", basePrice: "299.00" },
      { code: "daily.laundry", name: "Laundry coordination", description: "Drop-off and pickup. Laundry charges are extra.", pricingType: "FIXED", basePrice: "499.00", recurring: true },
      { code: "daily.housekeeping", name: "Housekeeping", description: "A housekeeping visit. Hours beyond the quotation are billed extra.", pricingType: "FIXED", basePrice: "999.00", recurring: true },
      { code: "daily.vehicle", name: "Vehicle servicing", description: "Leave the vehicle at a workshop you approve and collect it.", pricingType: "QUOTE" },
      { code: "daily.cab", name: "Local transportation", description: "Arrange a local ride. The fare is separate.", pricingType: "QUOTE" },
      { code: "daily.food", name: "Food delivery coordination", description: "Place an order with a restaurant or cook. Food is billed separately.", pricingType: "FIXED", basePrice: "199.00" },
      { code: "daily.documents", name: "Document pickup and delivery", description: "Collect papers from one address and deliver them to another.", pricingType: "FIXED", basePrice: "349.00" },
    ],
  },
  {
    code: "health",
    name: "Healthcare coordination",
    description: "Appointment and logistics coordination. Medical care is delivered only by licensed providers.",
    services: [
      { code: "health.doctor", name: "Doctor appointment", description: "Book an appointment with a doctor the family chooses.", pricingType: "QUOTE" },
      { code: "health.hospital", name: "Hospital coordination", description: "Help with hospital scheduling and paperwork logistics.", pricingType: "QUOTE" },
      { code: "health.diagnostic", name: "Diagnostic test booking", description: "Book a lab or scan the treating doctor has asked for.", pricingType: "QUOTE" },
      { code: "health.home", name: "Home healthcare coordination", description: "Introduce a licensed home-healthcare provider. Their clinical fees are separate.", pricingType: "QUOTE" },
      { code: "health.equipment", name: "Medical equipment", description: "Arrange rental or purchase of equipment from a supplier.", pricingType: "QUOTE" },
      { code: "health.admission", name: "Admission assistance", description: "Help the family through hospital admission logistics.", pricingType: "QUOTE" },
      { code: "health.ambulance", name: "Ambulance coordination", description: "Call a private ambulance service. This does not replace 108 or 112.", pricingType: "QUOTE" },
      { code: "health.records", name: "Medical document organisation", description: "Sort and file medical papers the family shares with us.", pricingType: "FIXED", basePrice: "699.00" },
    ],
  },
  {
    code: "personal",
    name: "Personal and family assistance",
    description: "Celebrations, travel help, and local errands.",
    services: [
      { code: "personal.birthday", name: "Birthday arrangement", description: "Coordinate a small celebration after you approve the quotation.", pricingType: "QUOTE" },
      { code: "personal.anniversary", name: "Anniversary arrangement", description: "Coordinate flowers, a dinner, or a family gathering.", pricingType: "QUOTE" },
      { code: "personal.festival", name: "Festival celebration", description: "Help prepare a home for a festival.", pricingType: "QUOTE" },
      { code: "personal.religious", name: "Religious event", description: "Coordinate a pooja or other religious observance with a priest the family chooses.", pricingType: "QUOTE" },
      { code: "personal.event", name: "Family event", description: "Coordinate vendors for a family gathering.", pricingType: "QUOTE" },
      { code: "personal.travel", name: "Travel assistance", description: "Help with local bookings. Tickets are purchased only after your approval.", pricingType: "QUOTE" },
      { code: "personal.errands", name: "Local errands", description: "A defined errand in the home city.", pricingType: "FIXED", basePrice: "399.00" },
    ],
  },
  {
    code: "emergency",
    name: "Emergency assistance",
    description: "Private local response. Not a substitute for police, fire, or ambulance services.",
    services: [
      { code: "emergency.response", name: "Local emergency response", description: "Alert the operations team and the assigned coordinator, then track the response. Call 112 or 108 first if someone is in danger.", pricingType: "QUOTE" },
    ],
  },
];

async function main() {
  for (const permission of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: permission.code },
      update: { name: permission.name, module: permission.module, description: permission.description },
      create: permission,
    });
  }

  for (const role of ROLE_DEFINITIONS) {
    const saved = await prisma.role.upsert({
      where: { code: role.code },
      update: { name: role.name, description: role.description, isSystem: true },
      create: { code: role.code, name: role.name, description: role.description, isSystem: true },
    });
    const existing = await prisma.rolePermission.count({ where: { roleId: saved.id } });
    const sync = process.env.SEED_SYNC_PERMISSIONS === "true";
    if (existing === 0 || sync) {
      if (sync) await prisma.rolePermission.deleteMany({ where: { roleId: saved.id } });
      const permissions = await prisma.permission.findMany({ where: { code: { in: role.permissions } } });
      await prisma.rolePermission.createMany({
        data: permissions.map((permission) => ({ roleId: saved.id, permissionId: permission.id })),
        skipDuplicates: true,
      });
    }
  }

  const countries = [
    ["IN", "India", "+91", true, true],
    ["AE", "United Arab Emirates", "+971", true, false],
    ["SA", "Saudi Arabia", "+966", true, false],
    ["QA", "Qatar", "+974", true, false],
    ["KW", "Kuwait", "+965", true, false],
    ["OM", "Oman", "+968", true, false],
    ["BH", "Bahrain", "+973", true, false],
    ["US", "United States", "+1", true, false],
    ["GB", "United Kingdom", "+44", true, false],
    ["SG", "Singapore", "+65", true, false],
    ["CA", "Canada", "+1", true, false],
    ["AU", "Australia", "+61", true, false],
  ] as const;
  for (const [code, name, dialCode, isResidence, isService] of countries) {
    await prisma.country.upsert({
      where: { code },
      update: { name, dialCode, isResidence, isService },
      create: { code, name, dialCode, isResidence, isService },
    });
  }

  const cities = [
    ["Bengaluru", "Karnataka"],
    ["Hyderabad", "Telangana"],
    ["Chennai", "Tamil Nadu"],
    ["Mumbai", "Maharashtra"],
    ["Pune", "Maharashtra"],
    ["Delhi", "Delhi"],
    ["Kochi", "Kerala"],
    ["Kolkata", "West Bengal"],
    ["Ahmedabad", "Gujarat"],
    ["Jaipur", "Rajasthan"],
    ["Coimbatore", "Tamil Nadu"],
    ["Mysuru", "Karnataka"],
    ["Visakhapatnam", "Andhra Pradesh"],
    ["Thiruvananthapuram", "Kerala"],
    ["Lucknow", "Uttar Pradesh"],
  ];
  for (const [name, state] of cities) {
    await prisma.city.upsert({
      where: { countryCode_state_name: { countryCode: "IN", state, name } },
      update: { isServiceable: true, timezone: "Asia/Kolkata" },
      create: { countryCode: "IN", state, name, timezone: "Asia/Kolkata", isServiceable: true },
    });
  }

  const currencies = [
    ["INR", "Indian rupee", "₹"],
    ["AED", "UAE dirham", "AED"],
    ["SAR", "Saudi riyal", "SAR"],
    ["QAR", "Qatari riyal", "QAR"],
    ["KWD", "Kuwaiti dinar", "KWD"],
    ["OMR", "Omani rial", "OMR"],
    ["BHD", "Bahraini dinar", "BHD"],
    ["USD", "US dollar", "$"],
    ["GBP", "Pound sterling", "£"],
    ["EUR", "Euro", "€"],
    ["SGD", "Singapore dollar", "S$"],
  ];
  for (const [code, name, symbol] of currencies) {
    await prisma.currency.upsert({
      where: { code },
      update: { name, symbol, isActive: true },
      create: { code, name, symbol, isActive: true },
    });
  }

  const languages = [
    ["en", "English", "English"],
    ["hi", "Hindi", "हिन्दी"],
    ["ar", "Arabic", "العربية"],
    ["ta", "Tamil", "தமிழ்"],
    ["te", "Telugu", "తెలుగు"],
    ["kn", "Kannada", "ಕನ್ನಡ"],
    ["ml", "Malayalam", "മലയാളം"],
  ];
  for (const [code, name, nativeName] of languages) {
    await prisma.language.upsert({
      where: { code },
      update: { name, nativeName, isActive: true },
      create: { code, name, nativeName, isActive: true },
    });
  }

  const gst = await prisma.taxRate.findFirst({ where: { countryCode: "IN", name: "GST" } });
  if (!gst) {
    await prisma.taxRate.create({ data: { countryCode: "IN", name: "GST", rate: "18.00", isActive: true } });
  }

  const emergencyNumbers = [
    ["Police, fire, and medical", "112", 1],
    ["Ambulance", "108", 2],
    ["Fire", "101", 3],
    ["Women helpline", "1091", 4],
    ["Senior citizen helpline", "14567", 5],
  ];
  for (const [name, number, sortOrder] of emergencyNumbers) {
    const existing = await prisma.emergencyDirectory.findFirst({ where: { countryCode: "IN", city: null, number } });
    if (!existing) {
      await prisma.emergencyDirectory.create({ data: { countryCode: "IN", name, number, sortOrder } });
    }
  }

  const serviceIds = new Map<string, string>();
  for (const [index, category] of categories.entries()) {
    const savedCategory = await prisma.serviceCategory.upsert({
      where: { code: category.code },
      update: { name: category.name, description: category.description, sortOrder: index, isActive: true },
      create: { code: category.code, name: category.name, description: category.description, sortOrder: index },
    });
    for (const service of category.services) {
      const saved = await prisma.service.upsert({
        where: { code: service.code },
        update: {
          name: service.name,
          description: service.description,
          pricingType: service.pricingType,
          basePrice: service.basePrice ?? null,
          isRecurringAllowed: Boolean(service.recurring),
          requiresQuotation: true,
          isActive: true,
          categoryId: savedCategory.id,
        },
        create: {
          categoryId: savedCategory.id,
          code: service.code,
          name: service.name,
          description: service.description,
          pricingType: service.pricingType,
          basePrice: service.basePrice ?? null,
          isRecurringAllowed: Boolean(service.recurring),
          requiresQuotation: true,
        },
      });
      serviceIds.set(service.code, saved.id);
    }
  }

  const plans = [
    {
      code: "HOME_CONNECT",
      name: "Basic – Home Connect",
      description: "A relationship manager and coordination for one home.",
      price: "1499.00",
      visitLimit: 1,
      sortOrder: 1,
      benefits: [
        "One dedicated relationship manager",
        "One included coordination visit each month",
        "Service requests and quotation approvals",
        "Visit notes in your account",
      ],
      services: ["home.inspection", "home.cleaning", "home.utilities", "personal.errands"],
    },
    {
      code: "FAMILY_CARE",
      name: "Premium – Family Care",
      description: "Home coordination plus regular parent visits.",
      price: "3999.00",
      visitLimit: 4,
      sortOrder: 2,
      benefits: [
        "Everything in Home Connect",
        "Four parent or home visits included each month",
        "Medicine pickup and grocery coordination",
        "Priority review of new requests",
      ],
      services: ["care.wellness", "care.visit", "care.medicine", "care.grocery", "home.cleaning"],
    },
    {
      code: "ELITE",
      name: "Elite – Complete Assistance",
      description: "Homes, parents, rentals, and office coordination under one manager.",
      price: "9999.00",
      visitLimit: 12,
      sortOrder: 3,
      benefits: [
        "Everything in Family Care",
        "Twelve coordination visits each month",
        "Rental and office request coordination",
        "A named backup coordinator",
      ],
      services: ["care.visit", "property.tenant", "property.rent", "office.setup", "home.inspection"],
    },
  ];
  for (const plan of plans) {
    const saved = await prisma.subscriptionPlan.upsert({
      where: { code: plan.code },
      update: {
        name: plan.name,
        description: plan.description,
        price: plan.price,
        visitLimit: plan.visitLimit,
        benefits: plan.benefits,
        sortOrder: plan.sortOrder,
      },
      create: {
        code: plan.code,
        name: plan.name,
        description: plan.description,
        price: plan.price,
        currency: "INR",
        billingFrequency: "MONTHLY",
        visitLimit: plan.visitLimit,
        benefits: plan.benefits,
        additionalChargeNote:
          "The subscription covers relationship management and the visit allowance. Provider charges, materials, travel, and out-of-plan visits are quoted and billed separately.",
        trialDays: 0,
        isPublic: true,
        sortOrder: plan.sortOrder,
      },
    });
    for (const code of plan.services) {
      const serviceId = serviceIds.get(code);
      if (!serviceId) continue;
      await prisma.subscriptionPlanService.upsert({
        where: { planId_serviceId: { planId: saved.id, serviceId } },
        update: { serviceChargeIncluded: false },
        create: { planId: saved.id, serviceId, serviceChargeIncluded: false },
      });
    }
  }

  for (const template of DEFAULT_TEMPLATES) {
    await prisma.notificationTemplate.upsert({
      where: { event_channel: { event: template.event, channel: template.channel } },
      update: { subject: template.subject, body: template.body, isActive: true },
      create: template,
    });
  }

  const settings: [string, object][] = [
    ["provider.defaultCommissionRate", { rate: 15 }],
    ["tax.applyByDefault", { enabled: true, countryCode: "IN" }],
    ["emergency.escalation", { acknowledgeWithinMinutes: 10, assignWithinMinutes: 20 }],
    ["company.bank", { accountName: "", bankName: "", accountNumber: "", ifsc: "", branch: "", instructions: "" }],
    ["announcement", { enabled: false, message: "" }],
  ];
  for (const [key, value] of settings) {
    await prisma.systemSetting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    });
  }

  await ensureAdmin();
  if (process.env.SEED_DEMO === "true" && process.env.NODE_ENV !== "production") {
    await seedDemo(serviceIds);
  }
}

async function ensureAdmin() {
  const email = (process.env.ADMIN_EMAIL || "admin@apniva.local").toLowerCase();
  let password = process.env.ADMIN_PASSWORD || "";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (!password) {
    if (existing || process.env.NODE_ENV === "production") {
      if (!existing && process.env.NODE_ENV === "production") {
        throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD before seeding production.");
      }
      return;
    }
    password = randomBytes(18).toString("base64url");
    writeFileSync(resolve(process.cwd(), "../../.admin-bootstrap.txt"), `email=${email}\npassword=${password}\n`, { flag: "w" });
    console.log("Wrote a one-time administrator password to .admin-bootstrap.txt");
  }
  if (existing) return;
  const adminRole = await prisma.role.findUniqueOrThrow({ where: { code: "ADMIN" } });
  const rounds = Number(process.env.BCRYPT_ROUNDS || 12);
  const user = await prisma.user.create({
    data: {
      displayName: process.env.ADMIN_NAME || "APNIVA Admin",
      email,
      phone: "+919800000099",
      passwordHash: await bcrypt.hash(password, rounds),
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: new Date(),
      locale: "en",
      timezone: "Asia/Kolkata",
      roles: { create: { roleId: adminRole.id } },
    },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "seed.admin_created", entityType: "User", entityId: user.id, metadata: { email } },
  });
}

async function seedDemo(serviceIds: Map<string, string>) {
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 10) {
    console.log("Skipped demo data because DEMO_PASSWORD is missing or shorter than 10 characters.");
    return;
  }
  const existing = await prisma.user.findUnique({ where: { email: "arun.menon@example.com" } });
  if (existing) return;
  const rounds = Number(process.env.BCRYPT_ROUNDS || 12);
  const passwordHash = await bcrypt.hash(password, rounds);
  const [customerRole, providerRole, managerRole] = await Promise.all([
    prisma.role.findUniqueOrThrow({ where: { code: "CUSTOMER" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "PROVIDER" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "RELATIONSHIP_MANAGER" } }),
  ]);
  const city = await prisma.city.findFirstOrThrow({ where: { name: "Bengaluru", state: "Karnataka" } });
  const plumbing = serviceIds.get("home.plumbing");
  if (!plumbing) return;

  const managerUser = await prisma.user.create({
    data: {
      displayName: "Farzana Sheikh",
      email: "farzana.sheikh@example.com",
      phone: "+919800000001",
      passwordHash,
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: new Date(),
      timezone: "Asia/Kolkata",
      roles: { create: { roleId: managerRole.id } },
      relationshipManagerProfile: { create: { employeeCode: "RM-1001" } },
    },
    include: { relationshipManagerProfile: true },
  });
  const providerUser = await prisma.user.create({
    data: {
      displayName: "Meena Plumbing",
      email: "meena.plumbing@example.com",
      phone: "+919800000002",
      passwordHash,
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: new Date(),
      roles: { create: { roleId: providerRole.id } },
      providerProfile: {
        create: {
          businessName: "Meena Plumbing Co",
          verificationStatus: "VERIFIED",
          commissionRate: "15.00",
          services: { create: { serviceId: plumbing } },
          areas: { create: { cityId: city.id } },
        },
      },
    },
  });
  const customerUser = await prisma.user.create({
    data: {
      displayName: "Arun Menon",
      email: "arun.menon@example.com",
      phone: "+971500000001",
      passwordHash,
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: new Date(),
      timezone: "Asia/Dubai",
      locale: "en",
      roles: { create: { roleId: customerRole.id } },
      customerProfile: {
        create: {
          fullName: "Arun Menon",
          countryOfResidence: "AE",
          cityOfResidence: "Dubai",
          homeCity: "Bengaluru",
          preferredCurrency: "INR",
          onboardingCompletedAt: new Date(),
        },
      },
    },
    include: { customerProfile: true },
  });
  const profile = customerUser.customerProfile!;
  const property = await prisma.property.create({
    data: {
      customerId: profile.id,
      name: "Indiranagar home",
      type: "HOUSE",
      ownershipType: "OWNED",
      line1: "18, 5th Cross, Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560038",
      countryCode: "IN",
      rooms: 3,
      accessInstructions: "Keys are with the neighbour in flat 2. Call before arriving.",
      emergencyContacts: [{ name: "Arun Menon", phone: "+971500000001", relationship: "Son" }],
      coordinatorId: managerUser.relationshipManagerProfile!.id,
    },
  });
  await prisma.familyMember.create({
    data: {
      customerId: profile.id,
      fullName: "Lakshmi Menon",
      relationship: "PARENT",
      city: "Bengaluru",
      state: "Karnataka",
      phone: "+919800000010",
      preferredHospital: "Manipal Hospital, Old Airport Road",
      doctorName: "Dr Anita Shah",
      doctorPhone: "+918012345678",
      doctorSpecialty: "General physician",
      emergencyContacts: [{ name: "Arun Menon", phone: "+971500000001", relationship: "Son" }],
      assistancePreferences: ["Morning visits", "Calls in Malayalam or English"],
      propertyId: property.id,
    },
  });
  await prisma.customerAssignment.create({
    data: {
      customerId: profile.id,
      relationshipManagerId: managerUser.relationshipManagerProfile!.id,
      isActive: true,
      note: "Sample assignment for local exploration.",
    },
  });
  await prisma.booking.create({
    data: {
      referenceCode: "APN-DEMO-000001",
      customerId: profile.id,
      serviceId: plumbing,
      propertyId: property.id,
      description: "The kitchen sink has been leaking for three days. Please inspect and share a quotation before any repair.",
      priority: "NORMAL",
      scheduleType: "ONE_TIME",
      status: "SUBMITTED",
      currency: "INR",
      assignedCoordinatorId: managerUser.relationshipManagerProfile!.id,
      createdById: customerUser.id,
      items: { create: { serviceId: plumbing, description: "Plumbing", quantity: 1, unitPrice: "0.00" } },
      statusHistory: { create: { toStatus: "SUBMITTED", actorId: customerUser.id, note: "Submitted by the customer." } },
    },
  });
  console.log("Demo accounts use DEMO_PASSWORD. Customer arun.menon@example.com, manager farzana.sheikh@example.com, provider meena.plumbing@example.com.");
  void providerUser;
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
