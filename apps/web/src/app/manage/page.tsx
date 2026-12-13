"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/lib/api";
import { BookingList } from "@/components/booking-list";
import { Card, ErrorBlock, LoadingBlock } from "@/components/ui";

export default function ManagerToday() {
  const customers = useQuery({ queryKey: ["assigned"], queryFn: () => api<{ items: { id: string }[] }>("/customers/assigned") });
  const emergencies = useQuery({ queryKey: ["emergencies"], queryFn: () => api<{ items: { status: string }[] }>("/emergencies") });
  if (customers.isLoading) return <LoadingBlock />;
  if (customers.isError) return <ErrorBlock message={customers.error.message} onRetry={() => customers.refetch()} />;
  const open = emergencies.data?.items.filter((item) => item.status !== "RESOLVED" && item.status !== "CLOSED").length || 0;
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl text-navy-900">Today</h1>
      <div className="grid gap-3 sm:grid-cols-2">
        <Card><p className="text-sm text-slate-500">Assigned families</p><p className="font-display text-3xl">{customers.data?.items.length || 0}</p></Card>
        <Link href="/manage/emergencies"><Card><p className="text-sm text-slate-500">Open emergencies</p><p className="font-display text-3xl">{open}</p></Card></Link>
      </div>
      <BookingList base="/manage/bookings" />
    </div>
  );
}
