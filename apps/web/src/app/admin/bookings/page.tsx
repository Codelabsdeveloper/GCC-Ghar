"use client";

import { BookingList } from "@/components/booking-list";

export default function AdminBookings() {
  return <div className="space-y-4"><h1 className="font-display text-4xl text-navy-900">Bookings</h1><BookingList base="/admin/bookings" /></div>;
}
