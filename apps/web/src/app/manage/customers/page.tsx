"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, Empty, ErrorBlock, LoadingBlock } from "@/components/ui";

type Customer = {
  id: string;
  fullName: string;
  homeCity: string | null;
  user: { phone: string | null; email: string | null };
  properties: { id: string; name: string; city: string }[];
  familyMembers: { id: string; fullName: string; relationship: string }[];
};

export default function ManagerCustomers() {
  const list = useQuery({ queryKey: ["assigned"], queryFn: () => api<{ items: Customer[] }>("/customers/assigned") });
  if (list.isLoading) return <LoadingBlock />;
  if (list.isError) return <ErrorBlock message={list.error.message} onRetry={() => list.refetch()} />;
  if (!list.data?.items.length) return <Empty title="No families assigned" body="An administrator assigns customers to you. You will not see anyone else." />;
  return (
    <div className="space-y-3">
      <h1 className="font-display text-4xl text-navy-900">Customers</h1>
      {list.data.items.map((customer) => (
        <Card key={customer.id}>
          <p className="font-semibold">{customer.fullName}</p>
          <p className="text-sm text-slate-600">{customer.homeCity} · {customer.user.phone} · {customer.user.email}</p>
          <p className="mt-2 text-sm">Homes: {customer.properties.map((item) => `${item.name} (${item.city})`).join(", ") || "none"}</p>
          <p className="text-sm">Family: {customer.familyMembers.map((item) => `${item.fullName} (${item.relationship})`).join(", ") || "none"}</p>
        </Card>
      ))}
    </div>
  );
}
