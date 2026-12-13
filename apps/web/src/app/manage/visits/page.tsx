"use client";

import { formatDateTime } from "@apniva/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, Empty, ErrorBlock, Field, Input, LoadingBlock, Select, Textarea } from "@/components/ui";

type Visit = { id: string; status: string; scheduledStart: string; checklist: { id: string; label: string; isChecked: boolean }[]; familyMember: { fullName: string } | null };
type Customer = { id: string; fullName: string; familyMembers: { id: string; fullName: string }[] };

export default function ManagerVisits() {
  const client = useQueryClient();
  const visits = useQuery({ queryKey: ["visits"], queryFn: () => api<{ items: Visit[] }>("/visits?pageSize=50") });
  const customers = useQuery({ queryKey: ["assigned"], queryFn: () => api<{ items: Customer[] }>("/customers/assigned") });
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<{ id: string }>("/auth/me") });
  const [customerId, setCustomerId] = useState("");
  const [familyMemberId, setFamilyMemberId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [observations, setObservations] = useState("");
  const [summary, setSummary] = useState("");
  const [error, setError] = useState("");
  const refresh = () => client.invalidateQueries({ queryKey: ["visits"] });
  const schedule = useMutation({
    mutationFn: () => api("/visits", { method: "POST", body: JSON.stringify({ customerId, familyMemberId: familyMemberId || null, assigneeId: me.data?.id, date, time, checklist: ["Wellness check", "Home safety", "Follow-up noted"], countsAgainstPlan: true }) }),
    onSuccess: refresh,
    onError: (err: Error) => setError(err.message),
  });
  const checkIn = useMutation({
    mutationFn: (id: string) => api(`/visits/${id}/check-in`, { method: "POST", body: JSON.stringify({ gpsConsent: false }) }),
    onSuccess: refresh,
    onError: (err: Error) => setError(err.message),
  });
  const report = useMutation({
    mutationFn: (visit: Visit) => api(`/visits/${visit.id}/report`, { method: "POST", body: JSON.stringify({ observations, customerSummary: summary, checklist: visit.checklist.map((item) => ({ id: item.id, checked: true })) }) }),
    onSuccess: refresh,
    onError: (err: Error) => setError(err.message),
  });
  if (visits.isLoading) return <LoadingBlock />;
  if (visits.isError) return <ErrorBlock message={visits.error.message} onRetry={() => visits.refetch()} />;
  const family = customers.data?.items.find((item) => item.id === customerId)?.familyMembers || [];
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl text-navy-900">Visits</h1>
      <Card className="space-y-3">
        <h2 className="font-display text-2xl">Schedule</h2>
        <Field label="Customer"><Select value={customerId} onChange={(event) => setCustomerId(event.target.value)}><option value="">Choose</option>{customers.data?.items.map((item) => <option key={item.id} value={item.id}>{item.fullName}</option>)}</Select></Field>
        <Field label="Family member"><Select value={familyMemberId} onChange={(event) => setFamilyMemberId(event.target.value)}><option value="">Property visit</option>{family.map((item) => <option key={item.id} value={item.id}>{item.fullName}</option>)}</Select></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Date"><Input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
          <Field label="Time"><Input type="time" value={time} onChange={(event) => setTime(event.target.value)} /></Field>
        </div>
        <Button disabled={!customerId || !date || !me.data?.id || schedule.isPending} onClick={() => schedule.mutate()}>Schedule visit</Button>
      </Card>
      {visits.data?.items.length ? visits.data.items.map((visit) => (
        <Card key={visit.id} className="space-y-2">
          <p className="font-semibold">{visit.familyMember?.fullName || "Visit"}</p>
          <p className="text-sm text-slate-600">{formatDateTime(visit.scheduledStart, "Asia/Kolkata")} · {visit.status}</p>
          {visit.status === "SCHEDULED" ? <Button variant="navy" onClick={() => checkIn.mutate(visit.id)}>Check in without location</Button> : null}
          {visit.status !== "COMPLETED" ? (
            <div className="space-y-2">
              <Textarea placeholder="What you observed" value={observations} onChange={(event) => setObservations(event.target.value)} />
              <Textarea placeholder="Summary the customer will read" value={summary} onChange={(event) => setSummary(event.target.value)} />
              <Button variant="ghost" onClick={() => report.mutate(visit)}>Submit report</Button>
            </div>
          ) : null}
        </Card>
      )) : <Empty title="No visits" body="Schedule a visit for an assigned family. Location is stored only with consent." />}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
