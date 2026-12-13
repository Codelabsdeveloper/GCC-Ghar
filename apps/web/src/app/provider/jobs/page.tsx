"use client";

import { BookingList } from "@/components/booking-list";

export default function ProviderJobs() {
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl text-navy-900">Jobs</h1>
      <BookingList base="/provider/jobs" />
    </div>
  );
}
