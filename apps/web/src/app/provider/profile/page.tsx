"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, ErrorBlock, Field, Input, LoadingBlock, Textarea } from "@/components/ui";

type Profile = { businessName: string; bio: string | null; bankIfsc: string | null; bankLast4: string | null; verificationStatus: string; services: { serviceId: string }[]; areas: { cityId: string }[] };

export default function ProviderProfilePage() {
  const client = useQueryClient();
  const profile = useQuery({ queryKey: ["provider-me"], queryFn: () => api<Profile>("/providers/me") });
  const cities = useQuery({ queryKey: ["cities"], queryFn: () => api<{ items: { id: string; name: string }[] }>("/reference/cities?serviceable=true") });
  const catalogue = useQuery({ queryKey: ["catalogue"], queryFn: () => api<{ items: { services: { id: string; name: string }[] }[] }>("/catalogue/categories") });
  const [businessName, setBusinessName] = useState("");
  const [bio, setBio] = useState("");
  const [bankIfsc, setBankIfsc] = useState("");
  const [bankHolderName, setBankHolderName] = useState("");
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [operatingCityIds, setOperatingCityIds] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!profile.data) return;
    setBusinessName(profile.data.businessName);
    setBio(profile.data.bio || "");
    setBankIfsc(profile.data.bankIfsc || "");
    setServiceIds(profile.data.services.map((item) => item.serviceId));
    setOperatingCityIds(profile.data.areas.map((item) => item.cityId));
  }, [profile.data]);
  const save = useMutation({
    mutationFn: () => api("/providers/me", { method: "PATCH", body: JSON.stringify({ businessName, bio, bankIfsc: bankIfsc || null, bankHolderName: bankHolderName || null, serviceIds, operatingCityIds }) }),
    onSuccess: () => { setMessage("Profile saved. Verification stays pending until operations reviews your documents."); client.invalidateQueries({ queryKey: ["provider-me"] }); },
    onError: (err: Error) => setError(err.message),
  });
  const upload = useMutation({
    mutationFn: (file: File) => {
      const body = new FormData();
      body.append("file", file);
      body.append("type", "IDENTITY");
      return api("/providers/me/documents", { method: "POST", body });
    },
    onSuccess: () => setMessage("Document received. It is stored for review and is not public."),
    onError: (err: Error) => setError(err.message),
  });
  if (profile.isLoading) return <LoadingBlock />;
  if (profile.isError) return <ErrorBlock message={profile.error.message} onRetry={() => profile.refetch()} />;
  const services = catalogue.data?.items.flatMap((item) => item.services) || [];
  function toggle(list: string[], id: string, set: (value: string[]) => void) {
    set(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }
  return (
    <Card className="mx-auto max-w-2xl space-y-4">
      <h1 className="font-display text-3xl text-navy-900">Provider profile</h1>
      <p className="text-sm text-slate-600">Status: {profile.data?.verificationStatus}. Bank account ending {profile.data?.bankLast4 || "not saved"}. Full account numbers are stored only when encryption is configured.</p>
      <Field label="Business name"><Input value={businessName} onChange={(event) => setBusinessName(event.target.value)} /></Field>
      <Field label="About the work you do"><Textarea value={bio} onChange={(event) => setBio(event.target.value)} /></Field>
      <Field label="Account holder"><Input value={bankHolderName} onChange={(event) => setBankHolderName(event.target.value)} /></Field>
      <Field label="IFSC"><Input value={bankIfsc} onChange={(event) => setBankIfsc(event.target.value)} /></Field>
      <fieldset>
        <legend className="text-sm font-medium">Services</legend>
        <div className="mt-2 grid gap-1 text-sm">{services.map((service) => <label key={service.id} className="flex gap-2"><input type="checkbox" checked={serviceIds.includes(service.id)} onChange={() => toggle(serviceIds, service.id, setServiceIds)} />{service.name}</label>)}</div>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-medium">Cities</legend>
        <div className="mt-2 grid gap-1 text-sm md:grid-cols-2">{cities.data?.items.map((city) => <label key={city.id} className="flex gap-2"><input type="checkbox" checked={operatingCityIds.includes(city.id)} onChange={() => toggle(operatingCityIds, city.id, setOperatingCityIds)} />{city.name}</label>)}</div>
      </fieldset>
      <Field label="Identity or business document"><Input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(event) => { const file = event.target.files?.[0]; if (file) upload.mutate(file); }} /></Field>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {message ? <p className="text-sm text-navy-800">{message}</p> : null}
      <Button disabled={save.isPending || serviceIds.length === 0 || operatingCityIds.length === 0} onClick={() => save.mutate()}>Save profile</Button>
    </Card>
  );
}
