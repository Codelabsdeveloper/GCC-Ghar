import type { BookingStatus } from "./booking";

export type StatusTone = "neutral" | "info" | "warning" | "success" | "danger";

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under review",
  QUOTATION_PENDING: "Quotation in progress",
  AWAITING_CUSTOMER_APPROVAL: "Awaiting your approval",
  APPROVED: "Approved",
  PROVIDER_ASSIGNED: "Provider assigned",
  SCHEDULED: "Scheduled",
  IN_PROGRESS: "In progress",
  AWAITING_CUSTOMER_CONFIRMATION: "Awaiting confirmation",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  REJECTED: "Rejected",
  DISPUTED: "Disputed",
};

const TONES: Record<BookingStatus, StatusTone> = {
  DRAFT: "neutral",
  SUBMITTED: "info",
  UNDER_REVIEW: "info",
  QUOTATION_PENDING: "warning",
  AWAITING_CUSTOMER_APPROVAL: "warning",
  APPROVED: "success",
  PROVIDER_ASSIGNED: "info",
  SCHEDULED: "info",
  IN_PROGRESS: "warning",
  AWAITING_CUSTOMER_CONFIRMATION: "warning",
  COMPLETED: "success",
  CANCELLED: "neutral",
  REJECTED: "danger",
  DISPUTED: "danger",
};

export function bookingStatusTone(status: BookingStatus): StatusTone {
  return TONES[status];
}

export function labelize(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
