"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, Empty, ErrorBlock, Field, Input, LoadingBlock, Textarea } from "@/components/ui";

export default function OfficePage() {
  const client = useQueryClient();
  const list = useQuery({ queryKey: ["office"], queryFn: () => api<{ items: { id: string; city: string; locality: string; status: string; monthlyBudget: string | null }[] }>("/office-requests") });
  const [form, setForm] = useState({ city: "Bengaluru", locality: "", monthlyBudget: "", notes: "" });
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: () => api("/office-requests", { method: "POST", body: JSON.stringify({ city: form.city, locality: form.locality, monthlyBudget: form.monthlyBudget || null, currency: "INR", notes: form.notes || null, facilities: [] }) }),
    onSuccess: () => { client.invalidateQueries({ queryKey: ["office"] }); setForm({ ...form, locality: "", notes: "" }); },
    onError: (err: Error) => setError(err.message),
  });
  if (list.isLoading) return <LoadingBlock />;
  if (list.isError) return <ErrorBlock message={list.error.message} onRetry={() => list.refetch()} />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3">
        <h1 className="font-display text-4xl text-navy-900">Office setup</h1>
        {list.data?.items.length ? list.data.items.map((item) => (
          <Card key={item.id}><p className="font-semibold">{item.locality}, {item.city}</p><p className="text-sm text-slate-600">{item.status}{item.monthlyBudget ? ` · budget ₹${item.monthlyBudget}` : ""}</p></Card>
        )) : <Empty title="No office briefs" body="Tell us the city, locality, and budget. We will quote site visits and setup separately." />}
      </div>
      <Card className="space-y-3">
        <Field label="City"><Input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></Field>
        <Field label="Locality"><Input value={form.locality} onChange={(event) => setForm({ ...form, locality: event.target.value })} /></Field>
        <Field label="Monthly rent budget (INR)"><Input value={form.monthlyBudget} onChange={(event) => setForm({ ...form, monthlyBudget: event.target.value })} placeholder="45000" /></Field>
        <Field label="What the office needs"><Textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button disabled={save.isPending || form.locality.trim().length < 2} onClick={() => save.mutate()}>Submit brief</Button>
      </Card>
    </div>
  );
}
