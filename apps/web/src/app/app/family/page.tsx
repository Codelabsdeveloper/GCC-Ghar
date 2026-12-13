"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, Empty, ErrorBlock, Field, Input, LoadingBlock, Select, Textarea } from "@/components/ui";

export default function FamilyPage() {
  const client = useQueryClient();
  const list = useQuery({ queryKey: ["family"], queryFn: () => api<{ items: { id: string; fullName: string; relationship: string; city: string | null; doctorName: string | null; medicalConsent: boolean }[] }>("/family") });
  const [fullName, setFullName] = useState("");
  const [relationship, setRelationship] = useState("PARENT");
  const [city, setCity] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [consent, setConsent] = useState(false);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: () => api("/family", { method: "POST", body: JSON.stringify({ fullName, relationship, city, doctorName, medicalConsent: consent, medicalInfo: consent && notes ? { notes } : null, emergencyContacts: [] }) }),
    onSuccess: () => { client.invalidateQueries({ queryKey: ["family"] }); setFullName(""); setNotes(""); },
    onError: (err: Error) => setError(err.message),
  });
  if (list.isLoading) return <LoadingBlock />;
  if (list.isError) return <ErrorBlock message={list.error.message} onRetry={() => list.refetch()} />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div>
        <h1 className="font-display text-4xl text-navy-900">Family</h1>
        <p className="mt-2 text-sm text-slate-600">Medical notes stay hidden from your relationship manager until you give consent. They can still see the doctor and hospital you name, because they need those in an emergency.</p>
        <div className="mt-4 space-y-3">
          {list.data?.items.length ? list.data.items.map((person) => (
            <Card key={person.id}><p className="font-semibold">{person.fullName}</p><p className="text-sm text-slate-600">{person.relationship}{person.city ? ` · ${person.city}` : ""}</p><p className="text-xs text-slate-500">{person.medicalConsent ? "Medical notes shared with the assigned manager" : "Medical notes private"}</p></Card>
          )) : <Empty title="No family profiles" body="Add a parent or relative you want us to visit." />}
        </div>
      </div>
      <Card className="space-y-3">
        <h2 className="font-display text-2xl">Add someone</h2>
        <Field label="Full name"><Input value={fullName} onChange={(event) => setFullName(event.target.value)} /></Field>
        <Field label="Relationship"><Select value={relationship} onChange={(event) => setRelationship(event.target.value)}><option value="PARENT">Parent</option><option value="SPOUSE">Spouse</option><option value="SIBLING">Sibling</option><option value="RELATIVE">Relative</option></Select></Field>
        <Field label="City"><Input value={city} onChange={(event) => setCity(event.target.value)} /></Field>
        <Field label="Doctor"><Input value={doctorName} onChange={(event) => setDoctorName(event.target.value)} /></Field>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /> I consent to storing medical notes and sharing them with my assigned relationship manager. This is not a medical record held by a clinic.</label>
        {consent ? <Field label="Notes, allergies, medicines"><Textarea value={notes} onChange={(event) => setNotes(event.target.value)} /></Field> : null}
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button onClick={() => save.mutate()} disabled={save.isPending || fullName.trim().length < 2}>Save profile</Button>
      </Card>
    </div>
  );
}
