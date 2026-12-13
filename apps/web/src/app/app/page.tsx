"use client";

import { BOOKING_STATUS_LABELS, bookingStatusTone, type BookingStatus } from "@apniva/shared";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/lib/api";
import { Badge, Button, Card, Empty, ErrorBlock, LoadingBlock } from "@/components/ui";

type Dashboard = {
  name: string;
  counts: { properties: number; family: number; emergencies: number; unread: number };
  pendingApprovals: number;
  bookings: { id: string; referenceCode: string; status: BookingStatus; service: string }[];
  manager: { name: string; phone: string | null; email: string | null; employeeCode: string } | null;
  subscription: { name: string; status: string; visitLimit: number | null; visitsUsed: number } | null;
  activity: { reference: string; to: string; note: string | null; at: string }[];
};

export default function DashboardPage() {
  const dash = useQuery({ queryKey: ["dashboard"], queryFn: () => api<Dashboard>("/customers/me/dashboard") });
  if (dash.isLoading) return <LoadingBlock />;
  if (dash.isError || !dash.data) return <ErrorBlock message={dash.error?.message || "Dashboard unavailable"} onRetry={() => dash.refetch()} />;
  const data = dash.data;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Good to see you</p>
          <h1 className="font-display text-4xl text-navy-900">{data.name.split(" ")[0]}, home is in hand.</h1>
        </div>
        <Link href="/app/bookings/new"><Button>New request</Button></Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Homes", data.counts.properties],
          ["Family", data.counts.family],
          ["Approvals", data.pendingApprovals],
          ["Alerts", data.counts.emergencies],
        ].map(([label, value]) => (
          <Card key={String(label)}><p className="text-sm text-slate-500">{label}</p><p className="font-display text-3xl text-navy-900">{value}</p></Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.3fr_.7fr]">
        <Card>
          <h2 className="font-display text-2xl text-navy-900">Open requests</h2>
          <div className="mt-4 space-y-3">
            {data.bookings.length === 0 ? <Empty title="No open requests" body="When you book a repair, a visit, or an errand, it will show here." /> : data.bookings.map((item) => (
              <Link key={item.id} href={`/app/bookings/${item.id}`} className="flex items-center justify-between rounded-2xl border border-line px-3 py-3">
                <span><span className="block font-semibold">{item.service}</span><span className="text-xs text-slate-500">{item.referenceCode}</span></span>
                <Badge tone={bookingStatusTone(item.status)}>{BOOKING_STATUS_LABELS[item.status]}</Badge>
              </Link>
            ))}
          </div>
        </Card>
        <Card className="bg-cream">
          <h2 className="font-display text-2xl text-navy-900">Your manager</h2>
          {data.manager ? (
            <div className="mt-3 text-sm">
              <p className="text-lg font-semibold">{data.manager.name}</p>
              <p>{data.manager.employeeCode}</p>
              <p>{data.manager.phone}</p>
              <p>{data.manager.email}</p>
            </div>
          ) : <p className="mt-3 text-sm text-slate-600">A relationship manager is assigned after your account is reviewed. You can still raise a request.</p>}
          {data.subscription ? <p className="mt-4 text-sm">Plan: {data.subscription.name} · {data.subscription.visitsUsed}/{data.subscription.visitLimit ?? "∞"} visits · {data.subscription.status}</p> : <p className="mt-4 text-sm">No subscription yet. Coordination can still be requested and quoted.</p>}
        </Card>
      </div>
    </div>
  );
}
