"use client";

import { BookingList } from "@/components/booking-list";

export default function ManagerBookings() {
  return <div className="space-y-4"><h1 className="font-display text-4xl text-navy-900">Requests</h1><BookingList base="/manage/bookings" /></div>;
}
