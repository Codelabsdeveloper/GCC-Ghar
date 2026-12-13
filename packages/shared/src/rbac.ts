export type PermissionDef = {
  code: string;
  name: string;
  module: string;
  description: string;
};

export const PERMISSIONS: readonly PermissionDef[] = [
  { code: "profile.read", name: "Read own profile", module: "profile", description: "View the signed-in profile." },
  { code: "profile.update", name: "Update own profile", module: "profile", description: "Update the signed-in profile." },
  { code: "auth.sessions.read", name: "Manage sessions", module: "auth", description: "View and revoke signed-in devices." },
  { code: "customers.read.own", name: "Read own customer account", module: "customers", description: "View the signed-in customer account." },
  { code: "customers.read.assigned", name: "Read assigned customers", module: "customers", description: "View customers assigned to the relationship manager." },
  { code: "customers.read.all", name: "Read all customers", module: "customers", description: "View every customer account." },
  { code: "customers.update.all", name: "Update customers", module: "customers", description: "Update customer operational records." },
  { code: "customers.suspend", name: "Suspend customers", module: "customers", description: "Suspend or reactivate customer accounts." },
  { code: "family.manage.own", name: "Manage own family", module: "family", description: "Create and update family profiles on the signed-in account." },
  { code: "family.read.assigned", name: "Read assigned family profiles", module: "family", description: "View family profiles for assigned customers." },
  { code: "family.medical.read", name: "Read medical details", module: "family", description: "Read medical details even outside the assigned-care consent path. Not granted by default." },
  { code: "properties.manage.own", name: "Manage own properties", module: "properties", description: "Create and update properties on the signed-in account." },
  { code: "properties.read.assigned", name: "Read assigned properties", module: "properties", description: "View properties for assigned customers." },
  { code: "properties.read.all", name: "Read all properties", module: "properties", description: "View every property." },
  { code: "catalogue.read", name: "Read catalogue", module: "catalogue", description: "View services and categories." },
  { code: "catalogue.manage", name: "Manage catalogue", module: "catalogue", description: "Create and update services, categories, and service areas." },
  { code: "bookings.create", name: "Create bookings", module: "bookings", description: "Create service requests." },
  { code: "bookings.read.own", name: "Read own bookings", module: "bookings", description: "View bookings on the signed-in customer account." },
  { code: "bookings.read.assigned", name: "Read assigned bookings", module: "bookings", description: "View bookings assigned to the user or their customers." },
  { code: "bookings.read.all", name: "Read all bookings", module: "bookings", description: "View every booking." },
  { code: "bookings.review", name: "Review bookings", module: "bookings", description: "Move bookings through operational review." },
  { code: "bookings.assign", name: "Assign bookings", module: "bookings", description: "Assign providers and coordinators." },
  { code: "bookings.transition.customer", name: "Customer booking actions", module: "bookings", description: "Approve, confirm, cancel, or dispute own bookings." },
  { code: "bookings.transition.provider", name: "Provider booking actions", module: "bookings", description: "Accept, progress, and complete assigned jobs." },
  { code: "bookings.transition.staff", name: "Staff booking actions", module: "bookings", description: "Operate the booking workflow for assigned or all bookings." },
  { code: "quotations.manage", name: "Manage quotations", module: "quotations", description: "Prepare and send quotations." },
  { code: "quotations.approve.own", name: "Approve own quotations", module: "quotations", description: "Approve or request changes to own quotations." },
  { code: "payments.read.own", name: "Read own payments", module: "payments", description: "View own invoices and payments." },
  { code: "payments.read.all", name: "Read all payments", module: "payments", description: "View invoices, payments, and payouts." },
  { code: "payments.record", name: "Record payments", module: "payments", description: "Confirm manual payments and payouts." },
  { code: "payments.refund", name: "Refund payments", module: "payments", description: "Request and record refunds." },
  { code: "subscriptions.read", name: "Read plans", module: "subscriptions", description: "View subscription plans." },
  { code: "subscriptions.manage.own", name: "Manage own subscription", module: "subscriptions", description: "Subscribe, change, or cancel the signed-in plan." },
  { code: "subscriptions.manage.all", name: "Manage subscriptions", module: "subscriptions", description: "Manage customer subscriptions." },
  { code: "plans.manage", name: "Manage plans", module: "subscriptions", description: "Configure subscription plans." },
  { code: "visits.read.own", name: "Read own visits", module: "visits", description: "View visits for the signed-in account." },
  { code: "visits.manage.assigned", name: "Manage assigned visits", module: "visits", description: "Schedule and report visits for assigned customers." },
  { code: "visits.manage.all", name: "Manage all visits", module: "visits", description: "Schedule and report any visit." },
  { code: "emergencies.create", name: "Raise emergencies", module: "emergencies", description: "Raise an emergency for the signed-in account." },
  { code: "emergencies.read.own", name: "Read own emergencies", module: "emergencies", description: "View emergencies on the signed-in account." },
  { code: "emergencies.manage", name: "Manage emergencies", module: "emergencies", description: "Acknowledge, assign, and resolve emergencies." },
  { code: "providers.profile.manage", name: "Manage provider profile", module: "providers", description: "Maintain the signed-in provider profile and documents." },
  { code: "providers.jobs.manage", name: "Manage provider jobs", module: "providers", description: "Accept and complete assigned jobs." },
  { code: "providers.read.all", name: "Read providers", module: "providers", description: "View provider accounts." },
  { code: "providers.verify", name: "Verify providers", module: "providers", description: "Approve or reject provider verification." },
  { code: "rm.customers.read", name: "Relationship manager workspace", module: "relationship", description: "Open the relationship manager workspace." },
  { code: "support.create", name: "Create support tickets", module: "support", description: "Open a support ticket." },
  { code: "support.read.own", name: "Read own tickets", module: "support", description: "View tickets opened by the signed-in user." },
  { code: "support.manage", name: "Manage support", module: "support", description: "Respond to and resolve support tickets." },
  { code: "notifications.read.own", name: "Read notifications", module: "notifications", description: "View and update own notifications." },
  { code: "notifications.manage.templates", name: "Manage notification templates", module: "notifications", description: "Edit notification templates." },
  { code: "reviews.create", name: "Write reviews", module: "reviews", description: "Review a completed booking." },
  { code: "reviews.read", name: "Read reviews", module: "reviews", description: "View customer reviews." },
  { code: "office.manage.own", name: "Manage own office requests", module: "office", description: "Submit and track office setup requests." },
  { code: "office.manage.assigned", name: "Manage assigned office requests", module: "office", description: "Progress office requests for assigned customers." },
  { code: "office.manage.all", name: "Manage all office requests", module: "office", description: "Progress any office request." },
  { code: "care.manage.own", name: "Manage own care coordination", module: "care", description: "Request healthcare coordination." },
  { code: "care.manage.assigned", name: "Manage assigned care coordination", module: "care", description: "Progress care coordination for assigned customers." },
  { code: "care.manage.all", name: "Manage all care coordination", module: "care", description: "Progress any care coordination request." },
  { code: "rentals.read.own", name: "Read own rentals", module: "rentals", description: "View tenants and rent records for own properties." },
  { code: "rentals.coordinate", name: "Coordinate rentals", module: "rentals", description: "Update rental coordination for assigned customers." },
  { code: "rentals.manage", name: "Manage rentals", module: "rentals", description: "Manage tenants and rent records." },
  { code: "users.manage", name: "Manage staff users", module: "admin", description: "Create staff accounts. Assigning an administrator also requires configuration access." },
  { code: "admin.dashboard", name: "Admin dashboard", module: "admin", description: "Open the operations dashboard." },
  { code: "admin.config", name: "Configure the platform", module: "admin", description: "Manage locations, taxes, roles, and system settings." },
  { code: "admin.audit.read", name: "Read audit logs", module: "admin", description: "View the audit trail." },
] as const;

const customer = [
  "profile.read",
  "profile.update",
  "auth.sessions.read",
  "customers.read.own",
  "family.manage.own",
  "properties.manage.own",
  "catalogue.read",
  "bookings.create",
  "bookings.read.own",
  "bookings.transition.customer",
  "quotations.approve.own",
  "payments.read.own",
  "subscriptions.read",
  "subscriptions.manage.own",
  "visits.read.own",
  "emergencies.create",
  "emergencies.read.own",
  "support.create",
  "support.read.own",
  "notifications.read.own",
  "reviews.create",
  "office.manage.own",
  "care.manage.own",
  "rentals.read.own",
];

const provider = [
  "profile.read",
  "profile.update",
  "auth.sessions.read",
  "providers.profile.manage",
  "providers.jobs.manage",
  "bookings.read.assigned",
  "bookings.transition.provider",
  "catalogue.read",
  "notifications.read.own",
  "payments.read.own",
  "support.create",
  "support.read.own",
];

const manager = [
  "profile.read",
  "profile.update",
  "auth.sessions.read",
  "rm.customers.read",
  "customers.read.assigned",
  "family.read.assigned",
  "properties.read.assigned",
  "catalogue.read",
  "bookings.read.assigned",
  "bookings.review",
  "bookings.assign",
  "bookings.transition.staff",
  "quotations.manage",
  "visits.manage.assigned",
  "emergencies.manage",
  "notifications.read.own",
  "support.manage",
  "office.manage.assigned",
  "care.manage.assigned",
  "rentals.coordinate",
  "reviews.read",
];

const operations = [
  "profile.read",
  "profile.update",
  "auth.sessions.read",
  "admin.dashboard",
  "users.manage",
  "customers.read.all",
  "customers.update.all",
  "customers.suspend",
  "properties.read.all",
  "catalogue.read",
  "providers.read.all",
  "providers.verify",
  "bookings.read.all",
  "bookings.review",
  "bookings.assign",
  "bookings.transition.staff",
  "quotations.manage",
  "payments.read.all",
  "payments.record",
  "subscriptions.manage.all",
  "visits.manage.all",
  "emergencies.manage",
  "support.manage",
  "reviews.read",
  "office.manage.all",
  "care.manage.all",
  "rentals.manage",
  "notifications.read.own",
];

export const ROLE_DEFINITIONS: { code: string; name: string; description: string; permissions: string[] }[] = [
  {
    code: "CUSTOMER",
    name: "Customer",
    description: "A person managing home, family, or business needs remotely.",
    permissions: customer,
  },
  {
    code: "PROVIDER",
    name: "Service provider",
    description: "A verified local professional who fulfils assigned jobs.",
    permissions: provider,
  },
  {
    code: "RELATIONSHIP_MANAGER",
    name: "Relationship manager",
    description: "A dedicated coordinator for an assigned set of customers.",
    permissions: manager,
  },
  {
    code: "OPERATIONS",
    name: "Operations",
    description: "Day-to-day operations without platform configuration or audit access.",
    permissions: operations,
  },
  {
    code: "ADMIN",
    name: "Administrator",
    description: "Full operational and configuration access, excluding medical records unless separately granted.",
    permissions: [
      ...operations,
      "admin.config",
      "admin.audit.read",
      "payments.refund",
      "plans.manage",
      "catalogue.manage",
      "notifications.manage.templates",
    ],
  },
];

export function hasPermission(permissions: readonly string[], code: string): boolean {
  return permissions.includes(code);
}

export function hasAnyPermission(permissions: readonly string[], codes: readonly string[]): boolean {
  return codes.some((code) => permissions.includes(code));
}

export function hasAllPermissions(permissions: readonly string[], codes: readonly string[]): boolean {
  return codes.every((code) => permissions.includes(code));
}

export type Portal = "customer" | "provider" | "manager" | "admin";

export function portalsFor(permissions: readonly string[]): Portal[] {
  const portals: Portal[] = [];
  if (hasPermission(permissions, "admin.dashboard")) portals.push("admin");
  if (hasPermission(permissions, "rm.customers.read")) portals.push("manager");
  if (hasPermission(permissions, "providers.profile.manage")) portals.push("provider");
  if (hasPermission(permissions, "properties.manage.own") && hasPermission(permissions, "bookings.create")) {
    portals.push("customer");
  }
  return portals;
}

export function homeFor(permissions: readonly string[]): string {
  const [portal] = portalsFor(permissions);
  switch (portal) {
    case "admin":
      return "/admin";
    case "manager":
      return "/manage";
    case "provider":
      return "/provider";
    default:
      return "/app";
  }
}

export type NavItem = {
  href: string;
  label: string;
  icon: string;
  anyPermissions: string[];
};

export const NAV: Record<Portal, NavItem[]> = {
  customer: [
    { href: "/app", label: "Home", icon: "home", anyPermissions: ["customers.read.own"] },
    { href: "/app/properties", label: "Homes", icon: "building", anyPermissions: ["properties.manage.own"] },
    { href: "/app/family", label: "Family", icon: "users", anyPermissions: ["family.manage.own"] },
    { href: "/app/services", label: "Services", icon: "grid", anyPermissions: ["catalogue.read"] },
    { href: "/app/bookings", label: "Requests", icon: "calendar", anyPermissions: ["bookings.read.own"] },
    { href: "/app/visits", label: "Visits", icon: "map", anyPermissions: ["visits.read.own"] },
    { href: "/app/care", label: "Healthcare", icon: "heart", anyPermissions: ["care.manage.own"] },
    { href: "/app/office", label: "Office setup", icon: "briefcase", anyPermissions: ["office.manage.own"] },
    { href: "/app/rentals", label: "Rentals", icon: "key", anyPermissions: ["rentals.read.own"] },
    { href: "/app/billing", label: "Billing", icon: "card", anyPermissions: ["payments.read.own"] },
    { href: "/app/support", label: "Support", icon: "life", anyPermissions: ["support.read.own"] },
    { href: "/app/account", label: "Account", icon: "user", anyPermissions: ["profile.read"] },
  ],
  provider: [
    { href: "/provider", label: "Today", icon: "home", anyPermissions: ["providers.jobs.manage"] },
    { href: "/provider/jobs", label: "Jobs", icon: "calendar", anyPermissions: ["providers.jobs.manage"] },
    { href: "/provider/earnings", label: "Earnings", icon: "card", anyPermissions: ["payments.read.own"] },
    { href: "/provider/profile", label: "Profile", icon: "user", anyPermissions: ["providers.profile.manage"] },
  ],
  manager: [
    { href: "/manage", label: "Today", icon: "home", anyPermissions: ["rm.customers.read"] },
    { href: "/manage/customers", label: "Customers", icon: "users", anyPermissions: ["customers.read.assigned"] },
    { href: "/manage/bookings", label: "Requests", icon: "calendar", anyPermissions: ["bookings.read.assigned"] },
    { href: "/manage/visits", label: "Visits", icon: "map", anyPermissions: ["visits.manage.assigned"] },
    { href: "/manage/emergencies", label: "Emergencies", icon: "alert", anyPermissions: ["emergencies.manage"] },
  ],
  admin: [
    { href: "/admin", label: "Overview", icon: "home", anyPermissions: ["admin.dashboard"] },
    { href: "/admin/customers", label: "Customers", icon: "users", anyPermissions: ["customers.read.all"] },
    { href: "/admin/providers", label: "Providers", icon: "briefcase", anyPermissions: ["providers.read.all"] },
    { href: "/admin/bookings", label: "Bookings", icon: "calendar", anyPermissions: ["bookings.read.all"] },
    { href: "/admin/services", label: "Catalogue", icon: "grid", anyPermissions: ["catalogue.manage", "catalogue.read"] },
    { href: "/admin/plans", label: "Plans", icon: "card", anyPermissions: ["plans.manage", "subscriptions.manage.all"] },
    { href: "/admin/finance", label: "Finance", icon: "card", anyPermissions: ["payments.read.all"] },
    { href: "/admin/emergencies", label: "Emergencies", icon: "alert", anyPermissions: ["emergencies.manage"] },
    { href: "/admin/support", label: "Support", icon: "life", anyPermissions: ["support.manage"] },
    { href: "/admin/settings", label: "Settings", icon: "settings", anyPermissions: ["admin.config"] },
    { href: "/admin/audit", label: "Audit", icon: "shield", anyPermissions: ["admin.audit.read"] },
  ],
};

export function visibleNav(portal: Portal, permissions: readonly string[]): NavItem[] {
  return NAV[portal].filter((item) => hasAnyPermission(permissions, item.anyPermissions));
}
