export const BOOKING_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "QUOTATION_PENDING",
  "AWAITING_CUSTOMER_APPROVAL",
  "APPROVED",
  "PROVIDER_ASSIGNED",
  "SCHEDULED",
  "IN_PROGRESS",
  "AWAITING_CUSTOMER_CONFIRMATION",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "DISPUTED",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_ACTORS = [
  "customer",
  "provider",
  "relationship_manager",
  "admin",
  "system",
] as const;

export type BookingActor = (typeof BOOKING_ACTORS)[number];

const TRANSITIONS: Record<BookingStatus, Partial<Record<BookingStatus, readonly BookingActor[]>>> = {
  DRAFT: {
    SUBMITTED: ["customer", "admin", "relationship_manager"],
    CANCELLED: ["customer", "admin"],
  },
  SUBMITTED: {
    UNDER_REVIEW: ["admin", "relationship_manager"],
    QUOTATION_PENDING: ["admin", "relationship_manager"],
    AWAITING_CUSTOMER_APPROVAL: ["system", "admin", "relationship_manager"],
    REJECTED: ["admin", "relationship_manager"],
    CANCELLED: ["customer", "admin"],
  },
  UNDER_REVIEW: {
    QUOTATION_PENDING: ["admin", "relationship_manager"],
    AWAITING_CUSTOMER_APPROVAL: ["admin", "relationship_manager", "system"],
    REJECTED: ["admin", "relationship_manager"],
    CANCELLED: ["customer", "admin"],
  },
  QUOTATION_PENDING: {
    AWAITING_CUSTOMER_APPROVAL: ["admin", "relationship_manager", "system"],
    CANCELLED: ["customer", "admin"],
    REJECTED: ["admin"],
  },
  AWAITING_CUSTOMER_APPROVAL: {
    APPROVED: ["customer", "admin"],
    QUOTATION_PENDING: ["customer", "admin", "relationship_manager", "system"],
    CANCELLED: ["customer", "admin"],
  },
  APPROVED: {
    PROVIDER_ASSIGNED: ["admin", "relationship_manager"],
    SCHEDULED: ["admin", "relationship_manager"],
    CANCELLED: ["customer", "admin"],
  },
  PROVIDER_ASSIGNED: {
    SCHEDULED: ["provider", "admin", "relationship_manager"],
    APPROVED: ["provider", "admin", "relationship_manager"],
    CANCELLED: ["customer", "admin"],
  },
  SCHEDULED: {
    IN_PROGRESS: ["provider", "relationship_manager", "admin"],
    CANCELLED: ["customer", "admin"],
    PROVIDER_ASSIGNED: ["admin", "relationship_manager"],
  },
  IN_PROGRESS: {
    AWAITING_CUSTOMER_CONFIRMATION: ["provider", "relationship_manager", "admin"],
    DISPUTED: ["customer", "admin"],
    CANCELLED: ["admin"],
  },
  AWAITING_CUSTOMER_CONFIRMATION: {
    COMPLETED: ["customer", "admin"],
    DISPUTED: ["customer", "admin"],
    IN_PROGRESS: ["admin", "relationship_manager"],
  },
  COMPLETED: {
    DISPUTED: ["customer", "admin"],
  },
  CANCELLED: {},
  REJECTED: {},
  DISPUTED: {
    IN_PROGRESS: ["admin"],
    COMPLETED: ["admin"],
    CANCELLED: ["admin"],
    AWAITING_CUSTOMER_CONFIRMATION: ["admin"],
  },
};

export function canTransition(from: BookingStatus, to: BookingStatus, actor: BookingActor): boolean {
  return (TRANSITIONS[from][to] ?? []).includes(actor);
}

export function allowedTargets(from: BookingStatus, actor: BookingActor): BookingStatus[] {
  return BOOKING_STATUSES.filter((status) => canTransition(from, status, actor));
}

export function assertTransition(from: BookingStatus, to: BookingStatus, actor: BookingActor): void {
  if (!canTransition(from, to, actor)) {
    throw new Error(`A ${actor.replaceAll("_", " ")} cannot move a booking from ${from} to ${to}.`);
  }
}

export function bookingActorFromPermissions(permissions: readonly string[]): BookingActor {
  if (permissions.includes("bookings.read.all") || permissions.includes("admin.dashboard")) return "admin";
  if (permissions.includes("bookings.transition.staff")) return "relationship_manager";
  if (permissions.includes("bookings.transition.provider")) return "provider";
  return "customer";
}

export const TERMINAL_BOOKING_STATUSES: readonly BookingStatus[] = ["CANCELLED", "REJECTED", "COMPLETED"];
