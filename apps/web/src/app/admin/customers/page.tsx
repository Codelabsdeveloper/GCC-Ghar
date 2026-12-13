"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, Empty, ErrorBlock, Field, Input, LoadingBlock, Select } from "@/components/ui";

type Customer = {
  id: string;
  fullName: string;
  homeCity: string | null;
  user: { id: string; email: string | null; phone: string | null; status: string };
  assignments: { relationshipManager: { id: string; user: { displayName: string } } }[];
};

export default function AdminCustomers() {
  const client = useQueryClient();
  const [q, setQ] = useState("");
  const list = useQuery({ queryKey: ["admin-customers", q], queryFn: () => api<{ items: Customer[] }>(`/admin/customers?q=${encodeURIComponent(q)}`) });
  const managers = useQuery({ queryKey: ["managers"], queryFn: () => api<{ items: { id: string; user: { displayName: string } }[] }>("/admin/managers") });
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const assign = useMutation({
    mutationFn: (customerId: string) => api(`/admin/customers/${customerId}/assign`, { method: "POST", body: JSON.stringify({ relationshipManagerId: choice[customerId] }) }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin-customers"] }),
    onError: (err: Error) => setError(err.message),
  });
  const status = useMutation({
    mutationFn: (user: { id: string; status: string }) => api(`/admin/users/${user.id}/status`, { method: "POST", body: JSON.stringify({ status: user.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED" }) }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin-customers"] }),
    onError: (err: Error) => setError(err.message),
  });
  if (list.isLoading) return <LoadingBlock />;
  if (list.isError) return <ErrorBlock message={list.error.message} onRetry={() => list.refetch()} />;
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl text-navy-900">Customers</h1>
      <Field label="Search"><Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Name, email, or home city" /></Field>
      {list.data?.items.length ? list.data.items.map((customer) => (
        <Card key={customer.id} className="space-y-2">
          <p className="font-semibold">{customer.fullName}</p>
          <p className="text-sm text-slate-600">{customer.homeCity} · {customer.user.email} · {customer.user.phone} · {customer.user.status}</p>
          <p className="text-sm">Manager: {customer.assignments[0]?.relationshipManager.user.displayName || "Unassigned"}</p>
          <div className="flex flex-wrap gap-2">
            <Select value={choice[customer.id] || ""} onChange={(event) => setChoice({ ...choice, [customer.id]: event.target.value })}>
              <option value="">Choose a manager</option>
              {managers.data?.items.map((manager) => <option key={manager.id} value={manager.id}>{manager.user.displayName}</option>)}
            </Select>
            <Button variant="navy" disabled={!choice[customer.id]} onClick={() => assign.mutate(customer.id)}>Assign</Button>
            <Button variant="ghost" onClick={() => status.mutate(customer.user)}>{customer.user.status === "SUSPENDED" ? "Reactivate" : "Suspend"}</Button>
          </div>
        </Card>
      )) : <Empty title="No customers" body="Registered customers appear after the database is seeded or someone creates an account." />}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
