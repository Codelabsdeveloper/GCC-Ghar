"use client";

import { EMERGENCY_DISCLAIMER } from "@apniva/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, Field, Select, Textarea } from "@/components/ui";

export default function EmergencyPage() {
  const directory = useQuery({ queryKey: ["emergency-directory"], queryFn: () => api<{ items: { name: string; number: string }[] }>("/reference/emergency-directory?country=IN") });
  const [category, setCategory] = useState("PARENT_ASSISTANCE");
  const [description, setDescription] = useState("");
  const [ack, setAck] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const raise = useMutation({
    mutationFn: () => api<{ referenceCode: string }>("/emergencies", { method: "POST", body: JSON.stringify({ category, description, disclaimerAcknowledged: true }) }),
    onSuccess: (item) => setResult(`Emergency ${item.referenceCode} is open. Your manager and the operations team have been notified.`),
    onError: (err: Error) => setError(err.message),
  });
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="font-display text-4xl text-navy-900">Emergency assistance</h1>
      <Card className="bg-cream text-sm leading-6">{EMERGENCY_DISCLAIMER}</Card>
      <Card>
        <h2 className="font-semibold">India public numbers</h2>
        <ul className="mt-2 text-sm">{directory.data?.items.map((item) => <li key={item.number}>{item.name}: {item.number}</li>)}</ul>
      </Card>
      <Card className="space-y-3">
        <Field label="What kind of help?"><Select value={category} onChange={(event) => setCategory(event.target.value)}><option value="MEDICAL">Medical</option><option value="HOME_SECURITY">Home security</option><option value="PROPERTY">Property</option><option value="ELECTRICAL_PLUMBING">Electrical or plumbing</option><option value="PARENT_ASSISTANCE">Parent assistance</option><option value="OTHER">Other</option></Select></Field>
        <Field label="What is happening?"><Textarea value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={ack} onChange={(event) => setAck(event.target.checked)} /> I understand this is private coordination and not a substitute for 112 or 108.</label>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        {result ? <p className="text-sm text-navy-800">{result}</p> : null}
        <Button variant="danger" disabled={!ack || description.trim().length < 10 || raise.isPending} onClick={() => raise.mutate()}>Raise emergency</Button>
      </Card>
    </div>
  );
}
