"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/lib/api";
import { Button, Card, ErrorBlock, LoadingBlock } from "@/components/ui";

export default function ServicesPage() {
  const catalogue = useQuery({
    queryKey: ["catalogue"],
    queryFn: () => api<{ items: { id: string; name: string; description: string | null; services: { id: string; name: string; description: string; basePrice: string | null; pricingType: string }[] }[] }>("/catalogue/categories"),
  });
  if (catalogue.isLoading) return <LoadingBlock />;
  if (catalogue.isError) return <ErrorBlock message={catalogue.error.message} onRetry={() => catalogue.refetch()} />;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl text-navy-900">Services</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">A listed price is a starting quotation. Subscription plans cover coordination and visit limits. The work itself is billed separately unless a quotation says otherwise.</p>
      </div>
      {catalogue.data?.items.map((category) => (
        <section key={category.id}>
          <h2 className="font-display text-2xl text-navy-800">{category.name}</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {category.services.map((service) => (
              <Card key={service.id}>
                <p className="font-semibold text-navy-900">{service.name}</p>
                <p className="mt-1 text-sm text-slate-600">{service.description}</p>
                <p className="mt-3 text-sm font-medium">{service.basePrice ? `From ₹${service.basePrice}` : "Quoted after review"} · {service.pricingType.toLowerCase()}</p>
                <Link href="/app/bookings/new" className="mt-3 inline-block"><Button variant="ghost">Request this</Button></Link>
              </Card>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
