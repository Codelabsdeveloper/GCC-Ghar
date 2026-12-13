"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button, Card, Empty, ErrorBlock, LoadingBlock } from "@/components/ui";

type Payment = { id: string; amount: string; currency: string; status: string; provider: string; manualReference: string | null; booking: { referenceCode: string } | null; invoice: { number: string } | null };

export default function FinancePage() {
  const client = useQueryClient();
  const payments = useQuery({ queryKey: ["payments"], queryFn: () => api<{ items: Payment[] }>("/payments?pageSize=50") });
  const confirm = useMutation({
    mutationFn: (id: string) => api(`/payments/${id}/confirm`, { method: "POST" }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["payments"] }),
  });
  if (payments.isLoading) return <LoadingBlock />;
  if (payments.isError) return <ErrorBlock message={payments.error.message} onRetry={() => payments.refetch()} />;
  return (
    <div className="space-y-3">
      <h1 className="font-display text-4xl text-navy-900">Finance</h1>
      <p className="text-sm text-slate-600">Manual transfers stay pending until you confirm them. Razorpay and international cards record a capture only after a verified gateway response.</p>
      {payments.data?.items.length ? payments.data.items.map((payment) => (
        <Card key={payment.id} className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold">{payment.currency} {payment.amount} · {payment.status}</p>
            <p className="text-sm text-slate-600">{payment.invoice?.number || payment.booking?.referenceCode || payment.id} · {payment.provider}{payment.manualReference ? ` · ${payment.manualReference}` : ""}</p>
          </div>
          {payment.status !== "CAPTURED" ? <Button onClick={() => confirm.mutate(payment.id)}>Confirm received</Button> : null}
        </Card>
      )) : <Empty title="No payments" body="Invoices appear when a customer approves a quotation or starts a subscription." />}
      {confirm.error ? <p className="text-sm text-danger">{confirm.error.message}</p> : null}
    </div>
  );
}
