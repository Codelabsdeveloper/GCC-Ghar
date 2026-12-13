"use client";

import { BOOKING_STATUS_LABELS, bookingStatusTone, type BookingStatus } from "@apniva/shared";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/lib/api";
import { Badge, Button, Card, Empty, ErrorBlock, LoadingBlock } from "@/components/ui";

export default function BookingsPage() {
  const list = useQuery({ queryKey: ["bookings"], queryFn: () => api<{ items: { id: string; referenceCode: string; status: BookingStatus; service: { name: string } }[] }>("/bookings") });
  if (list.isLoading) return <LoadingBlock />;
  if (list.isError) return <ErrorBlock message={list.error.message} onRetry={() => list.refetch()} />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="font-display text-4xl text-navy-900">Requests</h1><Link href="/app/bookings/new"><Button>New request</Button></Link></div>
      {list.data?.items.length ? list.data.items.map((item) => (
        <Link key={item.id} href={`/app/bookings/${item.id}`}><Card className="flex items-center justify-between"><div><p className="font-semibold">{item.service.name}</p><p className="text-sm text-slate-500">{item.referenceCode}</p></div><Badge tone={bookingStatusTone(item.status)}>{BOOKING_STATUS_LABELS[item.status]}</Badge></Card></Link>
      )) : <Empty title="Nothing booked yet" body="Choose a service and tell us what you need. You approve the quotation before work starts." />}
    </div>
  );
}
