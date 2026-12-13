"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, Empty, ErrorBlock, Field, Input, LoadingBlock, Select } from "@/components/ui";

const blank = { name: "", type: "APARTMENT", ownershipType: "OWNED", line1: "", city: "", state: "", postalCode: "", countryCode: "IN" };

export default function PropertiesPage() {
  const client = useQueryClient();
  const list = useQuery({ queryKey: ["properties"], queryFn: () => api<{ items: { id: string; name: string; line1: string; city: string; type: string }[] }>("/properties") });
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: () => api("/properties", { method: "POST", body: JSON.stringify({ ...form, rooms: null, emergencyContacts: [] }) }),
    onSuccess: () => { setForm(blank); client.invalidateQueries({ queryKey: ["properties"] }); },
    onError: (err: Error) => setError(err.message),
  });
  if (list.isLoading) return <LoadingBlock />;
  if (list.isError) return <ErrorBlock message={list.error.message} onRetry={() => list.refetch()} />;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_.9fr]">
      <div className="space-y-3">
        <h1 className="font-display text-4xl text-navy-900">Homes</h1>
        {list.data?.items.length ? list.data.items.map((item) => <Card key={item.id}><p className="font-semibold">{item.name}</p><p className="text-sm text-slate-600">{item.line1}, {item.city}</p><p className="text-xs uppercase text-slate-400">{item.type}</p></Card>) : <Empty title="No homes yet" body="Add the property you want looked after. You can add more than one city." />}
      </div>
      <Card className="space-y-3">
        <h2 className="font-display text-2xl">Add a home</h2>
        <Field label="Name"><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
        <Field label="Type"><Select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}><option value="HOUSE">House</option><option value="APARTMENT">Apartment</option><option value="VILLA">Villa</option><option value="OFFICE">Office</option></Select></Field>
        <Field label="Address"><Input value={form.line1} onChange={(event) => setForm({ ...form, line1: event.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="City"><Input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></Field>
          <Field label="State"><Input value={form.state} onChange={(event) => setForm({ ...form, state: event.target.value })} /></Field>
        </div>
        <Field label="Postal code"><Input value={form.postalCode} onChange={(event) => setForm({ ...form, postalCode: event.target.value })} /></Field>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button onClick={() => save.mutate()} disabled={save.isPending}>Save home</Button>
      </Card>
    </div>
  );
}
