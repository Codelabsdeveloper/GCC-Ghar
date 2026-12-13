"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, ErrorBlock, Field, Input, LoadingBlock, Select, Textarea } from "@/components/ui";

export default function CataloguePage() {
  const client = useQueryClient();
  const catalogue = useQuery({ queryKey: ["catalogue"], queryFn: () => api<{ items: { id: string; name: string; services: { id: string; name: string; basePrice: string | null; pricingType: string }[] }[] }>("/catalogue/categories") });
  const [form, setForm] = useState({ categoryId: "", code: "", name: "", description: "", pricingType: "QUOTE", basePrice: "" });
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: () => api("/catalogue/services", { method: "POST", body: JSON.stringify({ ...form, basePrice: form.basePrice || null, currency: "INR", requiresQuotation: form.pricingType !== "FIXED", isRecurringAllowed: false, isActive: true }) }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["catalogue"] }),
    onError: (err: Error) => setError(err.message),
  });
  if (catalogue.isLoading) return <LoadingBlock />;
  if (catalogue.isError) return <ErrorBlock message={catalogue.error.message} onRetry={() => catalogue.refetch()} />;
  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
      <div className="space-y-3">
        <h1 className="font-display text-4xl text-navy-900">Catalogue</h1>
        {catalogue.data?.items.map((category) => (
          <Card key={category.id}>
            <h2 className="font-semibold">{category.name}</h2>
            <ul className="mt-2 text-sm">{category.services.map((service) => <li key={service.id}>{service.name} · {service.pricingType}{service.basePrice ? ` · ₹${service.basePrice}` : ""}</li>)}</ul>
          </Card>
        ))}
      </div>
      <Card className="space-y-3">
        <h2 className="font-display text-2xl">Add a service</h2>
        <Field label="Category"><Select value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}><option value="">Choose</option>{catalogue.data?.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field>
        <Field label="Code"><Input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="home.painting" /></Field>
        <Field label="Name"><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
        <Field label="Description"><Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
        <Field label="Pricing"><Select value={form.pricingType} onChange={(event) => setForm({ ...form, pricingType: event.target.value })}><option value="QUOTE">Quote</option><option value="FIXED">Fixed</option><option value="HOURLY">Hourly</option></Select></Field>
        <Field label="Base price"><Input value={form.basePrice} onChange={(event) => setForm({ ...form, basePrice: event.target.value })} placeholder="1499.00" /></Field>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button disabled={save.isPending} onClick={() => save.mutate()}>Save service</Button>
      </Card>
    </div>
  );
}
