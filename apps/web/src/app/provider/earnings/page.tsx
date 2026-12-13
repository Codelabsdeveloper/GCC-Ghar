"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, Empty, ErrorBlock, LoadingBlock } from "@/components/ui";

export default function EarningsPage() {
  const earnings = useQuery({
    queryKey: ["earnings"],
    queryFn: () => api<{ pendingNet: string; items: { id: string; grossAmount: string; commissionAmount: string; netAmount: string; status: string; booking: { referenceCode: string } }[] }>("/providers/earnings"),
  });
  if (earnings.isLoading) return <LoadingBlock />;
  if (earnings.isError) return <ErrorBlock message={earnings.error.message} onRetry={() => earnings.refetch()} />;
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl text-navy-900">Earnings</h1>
      <Card><p className="text-sm text-slate-500">Recorded, not yet paid out</p><p className="font-display text-3xl">₹{earnings.data?.pendingNet}</p><p className="mt-2 text-xs text-slate-500">A payout here is a ledger entry. It is not a bank transfer until finance pays it.</p></Card>
      {earnings.data?.items.length ? earnings.data.items.map((item) => (
        <Card key={item.id}><p className="font-semibold">{item.booking.referenceCode}</p><p className="text-sm">Gross ₹{item.grossAmount} · commission ₹{item.commissionAmount} · net ₹{item.netAmount} · {item.status}</p></Card>
      )) : <Empty title="No earnings yet" body="A completed job with an approved quotation creates an earning after the customer confirms." />}
    </div>
  );
}
