"use client";

import { formatMoney } from "@apniva/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, ErrorBlock, Field, Input, LoadingBlock, Select, Textarea } from "@/components/ui";

type Plan = { id: string; code: string; name: string; price: string; currency: string; description: string; additionalChargeNote: string; visitLimit: number | null; isActive: boolean };

export default function PlansPage() {
  const client = useQueryClient();
  const plans = useQuery({ queryKey: ["admin-plans"], queryFn: () => api<{ items: Plan[] }>("/admin/plans") });
  const [form, setForm] = useState({ code: "", name: "", description: "", price: "", visitLimit: "4", benefits: "Dedicated relationship manager", additionalChargeNote: "Service work is quoted separately from this plan fee.", trialDays: "0" });
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: () => api("/subscriptions/plans", {
      method: "POST",
      body: JSON.stringify({
        ...form,
        currency: "INR",
        billingFrequency: "MONTHLY",
        visitLimit: Number(form.visitLimit),
        benefits: form.benefits.split("\n").map((item) => item.trim()).filter(Boolean),
        trialDays: Number(form.trialDays),
        isActive: true,
        isPublic: true,
        serviceIds: [],
      }),
    }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin-plans"] }),
    onError: (err: Error) => setError(err.message),
  });
  if (plans.isLoading) return <LoadingBlock />;
  if (plans.isError) return <ErrorBlock message={plans.error.message} onRetry={() => plans.refetch()} />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3">
        <h1 className="font-display text-4xl text-navy-900">Plans</h1>
        <p className="text-sm text-slate-600">A plan fee never includes service charges. Included service links stay billable unless you later mark a line as included.</p>
        {plans.data?.items.map((plan) => <Card key={plan.id}><p className="font-semibold">{plan.name}</p><p className="text-sm">{formatMoney(plan.price, plan.currency)} / month · visits {plan.visitLimit ?? "unlimited"} · {plan.isActive ? "active" : "hidden"}</p><p className="mt-2 text-sm text-slate-600">{plan.additionalChargeNote}</p></Card>)}
      </div>
      <Card className="space-y-3">
        <Field label="Code"><Input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} placeholder="FAMILY_PLUS" /></Field>
        <Field label="Name"><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
        <Field label="Description"><Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
        <Field label="Monthly price"><Input value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder="3999.00" /></Field>
        <Field label="Visit limit"><Input value={form.visitLimit} onChange={(event) => setForm({ ...form, visitLimit: event.target.value })} /></Field>
        <Field label="Benefits, one per line"><Textarea value={form.benefits} onChange={(event) => setForm({ ...form, benefits: event.target.value })} /></Field>
        <Field label="Charge note"><Textarea value={form.additionalChargeNote} onChange={(event) => setForm({ ...form, additionalChargeNote: event.target.value })} /></Field>
        <Field label="Trial days"><Select value={form.trialDays} onChange={(event) => setForm({ ...form, trialDays: event.target.value })}><option value="0">None</option><option value="7">7</option><option value="14">14</option></Select></Field>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button disabled={save.isPending} onClick={() => save.mutate()}>Create plan</Button>
      </Card>
    </div>
  );
}
