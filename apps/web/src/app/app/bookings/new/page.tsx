"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, ErrorBlock, Field, Input, LoadingBlock, Select, Textarea } from "@/components/ui";

export default function NewBookingPage() {
  const router = useRouter();
  const catalogue = useQuery({ queryKey: ["catalogue"], queryFn: () => api<{ items: { name: string; services: { id: string; name: string; description: string; basePrice: string | null; pricingType: string }[] }[] }>("/catalogue/categories") });
  const properties = useQuery({ queryKey: ["properties"], queryFn: () => api<{ items: { id: string; name: string; city: string }[] }>("/properties") });
  const [serviceId, setServiceId] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [description, setDescription] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [timeWindow, setTimeWindow] = useState("MORNING");
  const [error, setError] = useState("");
  const create = useMutation({
    mutationFn: () => api<{ id: string }>("/bookings", { method: "POST", body: JSON.stringify({ serviceId, propertyId, description, preferredDate: preferredDate || null, timeWindow, priority: "NORMAL", scheduleType: "ONE_TIME" }) }),
    onSuccess: (booking) => router.push(`/app/bookings/${booking.id}`),
    onError: (err: Error) => setError(err.message),
  });
  if (catalogue.isLoading) return <LoadingBlock />;
  if (catalogue.isError) return <ErrorBlock message={catalogue.error.message} />;
  return (
    <Card className="mx-auto max-w-2xl space-y-4">
      <h1 className="font-display text-3xl text-navy-900">What do you need done?</h1>
      <Field label="Service">
        <Select value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
          <option value="">Choose a service</option>
          {catalogue.data?.items.map((category) => <optgroup key={category.name} label={category.name}>{category.services.map((service) => <option key={service.id} value={service.id}>{service.name}{service.basePrice ? ` · ₹${service.basePrice}` : " · quoted"}</option>)}</optgroup>)}
        </Select>
      </Field>
      <Field label="Home">
        <Select value={propertyId} onChange={(event) => setPropertyId(event.target.value)}>
          <option value="">Choose a property</option>
          {properties.data?.items.map((property) => <option key={property.id} value={property.id}>{property.name} · {property.city}</option>)}
        </Select>
      </Field>
      <Field label="What should we know?"><Textarea value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Preferred date"><Input type="date" value={preferredDate} onChange={(event) => setPreferredDate(event.target.value)} /></Field>
        <Field label="Time of day"><Select value={timeWindow} onChange={(event) => setTimeWindow(event.target.value)}><option value="MORNING">Morning</option><option value="AFTERNOON">Afternoon</option><option value="EVENING">Evening</option></Select></Field>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button disabled={create.isPending || description.trim().length < 10} onClick={() => create.mutate()}>Submit request</Button>
    </Card>
  );
}
