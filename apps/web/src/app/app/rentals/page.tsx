"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, Empty, ErrorBlock, Field, Input, LoadingBlock, Select } from "@/components/ui";

type Tenant = { id: string; fullName: string; rentAmount: string; currency: string; property: { name: string }; rents: { id: string; periodLabel: string; amount: string; status: string }[] };

export default function RentalsPage() {
  const client = useQueryClient();
  const tenants = useQuery({ queryKey: ["tenants"], queryFn: () => api<{ items: Tenant[] }>("/tenants") });
  const properties = useQuery({ queryKey: ["properties"], queryFn: () => api<{ items: { id: string; name: string }[] }>("/properties") });
  const [form, setForm] = useState({ propertyId: "", fullName: "", leaseStart: "", rentAmount: "" });
  const [period, setPeriod] = useState({ tenantId: "", periodLabel: "", amount: "" });
  const [error, setError] = useState("");
  const refresh = () => client.invalidateQueries({ queryKey: ["tenants"] });
  const addTenant = useMutation({
    mutationFn: () => api("/tenants", { method: "POST", body: JSON.stringify({ ...form, currency: "INR" }) }),
    onSuccess: () => { refresh(); setForm({ ...form, fullName: "", rentAmount: "" }); },
    onError: (err: Error) => setError(err.message),
  });
  const addRent = useMutation({
    mutationFn: () => api("/rent-records", { method: "POST", body: JSON.stringify({ ...period, currency: "INR" }) }),
    onSuccess: refresh,
    onError: (err: Error) => setError(err.message),
  });
  const decide = useMutation({
    mutationFn: (payload: { id: string; status: string }) => api(`/rent-records/${payload.id}`, { method: "POST", body: JSON.stringify({ status: payload.status }) }),
    onSuccess: refresh,
    onError: (err: Error) => setError(err.message),
  });
  if (tenants.isLoading) return <LoadingBlock />;
  if (tenants.isError) return <ErrorBlock message={tenants.error.message} onRetry={() => tenants.refetch()} />;
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl text-navy-900">Rentals</h1>
      <p className="text-sm text-slate-600">Only you, or finance staff, can mark rent as received. A coordinator can record that collection was arranged.</p>
      {tenants.data?.items.length ? tenants.data.items.map((tenant) => (
        <Card key={tenant.id}>
          <p className="font-semibold">{tenant.fullName}</p>
          <p className="text-sm text-slate-600">{tenant.property.name} · {tenant.currency} {tenant.rentAmount}</p>
          <ul className="mt-3 space-y-2 text-sm">
            {tenant.rents.map((rent) => (
              <li key={rent.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>{rent.periodLabel} · {rent.amount} · {rent.status}</span>
                {rent.status !== "RECEIVED" ? <Button onClick={() => decide.mutate({ id: rent.id, status: "RECEIVED" })}>I received this</Button> : null}
              </li>
            ))}
          </ul>
        </Card>
      )) : <Empty title="No tenants" body="Add a tenant when a property is let. Rent records stay expected until you confirm the money arrived." />}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="font-display text-2xl">Add a tenant</h2>
          <Field label="Property"><Select value={form.propertyId} onChange={(event) => setForm({ ...form, propertyId: event.target.value })}><option value="">Choose</option>{properties.data?.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field>
          <Field label="Name"><Input value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} /></Field>
          <Field label="Lease start"><Input type="date" value={form.leaseStart} onChange={(event) => setForm({ ...form, leaseStart: event.target.value })} /></Field>
          <Field label="Monthly rent"><Input value={form.rentAmount} onChange={(event) => setForm({ ...form, rentAmount: event.target.value })} placeholder="25000.00" /></Field>
          <Button disabled={addTenant.isPending} onClick={() => addTenant.mutate()}>Save tenant</Button>
        </Card>
        <Card className="space-y-3">
          <h2 className="font-display text-2xl">Expect a payment</h2>
          <Field label="Tenant"><Select value={period.tenantId} onChange={(event) => setPeriod({ ...period, tenantId: event.target.value })}><option value="">Choose</option>{tenants.data?.items.map((item) => <option key={item.id} value={item.id}>{item.fullName}</option>)}</Select></Field>
          <Field label="Period"><Input value={period.periodLabel} onChange={(event) => setPeriod({ ...period, periodLabel: event.target.value })} placeholder="April 2026" /></Field>
          <Field label="Amount"><Input value={period.amount} onChange={(event) => setPeriod({ ...period, amount: event.target.value })} /></Field>
          <Button variant="navy" disabled={addRent.isPending} onClick={() => addRent.mutate()}>Record expected rent</Button>
        </Card>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
