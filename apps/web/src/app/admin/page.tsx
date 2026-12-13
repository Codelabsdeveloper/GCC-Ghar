"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, ErrorBlock, LoadingBlock } from "@/components/ui";

export default function AdminHome() {
  const metrics = useQuery({
    queryKey: ["metrics"],
    queryFn: () => api<Record<string, number | string | null>>("/admin/metrics"),
  });
  if (metrics.isLoading) return <LoadingBlock />;
  if (metrics.isError) return <ErrorBlock message={metrics.error.message} onRetry={() => metrics.refetch()} />;
  const labels: Record<string, string> = {
    customers: "Customers",
    activeCustomers: "Active customers",
    providers: "Providers",
    verifiedProviders: "Verified providers",
    bookings: "Bookings",
    pendingBookings: "Pending bookings",
    completedBookings: "Completed",
    emergencies: "Open emergencies",
    monthlyRevenue: "Revenue this month",
    pendingPayments: "Pending payments",
    satisfaction: "Average rating",
  };
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl text-navy-900">Operations</h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(labels).map(([key, label]) => (
          <Card key={key}><p className="text-sm text-slate-500">{label}</p><p className="font-display text-3xl text-navy-900">{metrics.data?.[key] ?? "—"}</p></Card>
        ))}
      </div>
    </div>
  );
}
