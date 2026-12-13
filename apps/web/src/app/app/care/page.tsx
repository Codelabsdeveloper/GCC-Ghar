"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, Empty, ErrorBlock, Field, Input, LoadingBlock, Select, Textarea } from "@/components/ui";

const types = ["DOCTOR_APPOINTMENT", "HOSPITAL", "DIAGNOSTIC", "HOME_HEALTHCARE", "EQUIPMENT", "ADMISSION", "AMBULANCE", "DOCUMENTS"];

export default function CarePage() {
  const client = useQueryClient();
  const list = useQuery({ queryKey: ["care"], queryFn: () => api<{ notice: string; items: { id: string; type: string; description: string; status: string }[] }>("/care-requests") });
  const [type, setType] = useState("DOCTOR_APPOINTMENT");
  const [description, setDescription] = useState("");
  const [preferredProviderName, setPreferredProviderName] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: () => api("/care-requests", { method: "POST", body: JSON.stringify({ type, description, preferredProviderName: preferredProviderName || null, date: date || null, time: "10:00" }) }),
    onSuccess: () => { setDescription(""); client.invalidateQueries({ queryKey: ["care"] }); },
    onError: (err: Error) => setError(err.message),
  });
  if (list.isLoading) return <LoadingBlock />;
  if (list.isError) return <ErrorBlock message={list.error.message} onRetry={() => list.refetch()} />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3">
        <h1 className="font-display text-4xl text-navy-900">Healthcare coordination</h1>
        <Card className="bg-cream text-sm">{list.data?.notice}</Card>
        {list.data?.items.length ? list.data.items.map((item) => (
          <Card key={item.id}><p className="text-xs uppercase text-slate-500">{item.type.replaceAll("_", " ")}</p><p className="mt-1 text-sm">{item.description}</p><p className="text-xs text-slate-500">{item.status}</p></Card>
        )) : <Empty title="No coordination requests" body="Ask us to book a doctor, a test, or hospital support. Clinical care stays with licensed professionals." />}
      </div>
      <Card className="space-y-3">
        <Field label="Type"><Select value={type} onChange={(event) => setType(event.target.value)}>{types.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ").toLowerCase()}</option>)}</Select></Field>
        <Field label="What do you need?"><Textarea value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
        <Field label="Preferred hospital or doctor"><Input value={preferredProviderName} onChange={(event) => setPreferredProviderName(event.target.value)} /></Field>
        <Field label="Preferred date"><Input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button disabled={save.isPending || description.trim().length < 10} onClick={() => save.mutate()}>Request coordination</Button>
      </Card>
    </div>
  );
}
