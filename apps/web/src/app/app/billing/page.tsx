"use client";

import { formatMoney } from "@apniva/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, Empty, ErrorBlock, Input, LoadingBlock } from "@/components/ui";

type Payment = { id: string; amount: string; currency: string; status: string; booking: { referenceCode: string } | null; invoice: { number: string } | null };
type Plan = { id: string; name: string; price: string; currency: string; additionalChargeNote: string };

export default function BillingPage() {
  const client = useQueryClient();
  const payments = useQuery({ queryKey: ["payments"], queryFn: () => api<{ items: Payment[] }>("/payments") });
  const plans = useQuery({ queryKey: ["plans"], queryFn: () => api<{ items: Plan[] }>("/subscriptions/plans") });
  const mine = useQuery({ queryKey: ["subscription"], queryFn: () => api<{ subscription: { status: string; plan: { name: string } } | null }>("/subscriptions/me") });
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const refresh = () => { client.invalidateQueries({ queryKey: ["payments"] }); client.invalidateQueries({ queryKey: ["subscription"] }); };
  const subscribe = useMutation({
    mutationFn: (planId: string) => api("/subscriptions", { method: "POST", body: JSON.stringify({ planId }) }),
    onSuccess: () => { setMessage("Subscription started. Pay the invoice below. The plan fee does not include service work."); refresh(); },
    onError: (err: Error) => setError(err.message),
  });
  const intent = useMutation({
    mutationFn: (id: string) => api<{ message: string; configured: boolean }>(`/payments/${id}/intent`, { method: "POST", body: JSON.stringify({ method: "MANUAL" }) }),
    onSuccess: (result) => setMessage(result.message),
    onError: (err: Error) => setError(err.message),
  });
  const proof = useMutation({
    mutationFn: (id: string) => api(`/payments/${id}/manual-proof`, { method: "POST", body: JSON.stringify({ reference }) }),
    onSuccess: () => { setMessage("Reference submitted. Finance will confirm it before the payment is marked received."); refresh(); },
    onError: (err: Error) => setError(err.message),
  });
  if (payments.isLoading) return <LoadingBlock />;
  if (payments.isError) return <ErrorBlock message={payments.error.message} onRetry={() => payments.refetch()} />;
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl text-navy-900">Billing</h1>
      <Card>
        <p className="text-sm text-slate-500">Current plan</p>
        <p className="font-semibold">{mine.data?.subscription ? `${mine.data.subscription.plan.name} · ${mine.data.subscription.status}` : "None"}</p>
        {!mine.data?.subscription ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {plans.data?.items.map((plan) => <Button key={plan.id} variant="navy" onClick={() => subscribe.mutate(plan.id)}>{plan.name} · {formatMoney(plan.price, plan.currency)}</Button>)}
          </div>
        ) : null}
      </Card>
      {payments.data?.items.length ? payments.data.items.map((payment) => (
        <Card key={payment.id} className="space-y-3">
          <p className="font-semibold">{payment.currency} {payment.amount} · {payment.status}</p>
          <p className="text-sm text-slate-600">{payment.invoice?.number || payment.booking?.referenceCode || "Payment"}</p>
          {payment.status === "PENDING" || payment.status === "PROOF_SUBMITTED" ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => intent.mutate(payment.id)}>Show bank transfer</Button>
              <Input className="max-w-xs" placeholder="Transfer reference" value={reference} onChange={(event) => setReference(event.target.value)} />
              <Button disabled={reference.trim().length < 3} onClick={() => proof.mutate(payment.id)}>Submit reference</Button>
            </div>
          ) : null}
        </Card>
      )) : <Empty title="No invoices yet" body="Approving a quotation, or starting a plan, creates a payment here. It stays pending until finance confirms it." />}
      {message ? <p className="text-sm text-navy-800">{message}</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
