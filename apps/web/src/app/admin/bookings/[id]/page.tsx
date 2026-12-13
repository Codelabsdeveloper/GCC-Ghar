"use client";

import { useParams } from "next/navigation";
import { BookingDetail } from "@/components/booking-detail";

export default function AdminBooking() {
  const params = useParams<{ id: string }>();
  return <BookingDetail id={params.id} />;
}
