"use client";

import { BOOKING_STATUS_LABELS, bookingStatusTone, type BookingStatus } from "@apniva/shared";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/lib/api";
import { Badge, Card, Empty, ErrorBlock, LoadingBlock } from "./ui";

export function BookingList({ base }: { base: string }) {
  const list = useQuery({
    queryKey: ["bookings", base],
    queryFn: () => api<{ items: { id: string; referenceCode: string; status: BookingStatus; description: string; service: { name: string }; customer: { fullName: string } }[] }>("/bookings?pageSize=50"),
  });
  if (list.isLoading) return <LoadingBlock />;
  if (list.isError) return <ErrorBlock message={list.error.message} onRetry={() => list.refetch()} />;
  if (!list.data?.items.length) return <Empty title="No requests" body="Requests you can see will appear here." />;
  return (
    <div className="space-y-3">
      {list.data.items.map((item) => (
        <Link key={item.id} href={`${base}/${item.id}`}>
          <Card className="flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold">{item.service.name}</p>
              <p className="text-sm text-slate-600">{item.customer.fullName} · {item.referenceCode}</p>
            </div>
            <Badge tone={bookingStatusTone(item.status)}>{BOOKING_STATUS_LABELS[item.status]}</Badge>
          </Card>
        </Link>
      ))}
    </div>
  );
}
