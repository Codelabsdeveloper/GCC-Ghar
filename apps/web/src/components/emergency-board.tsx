"use client";

import { EMERGENCY_DISCLAIMER } from "@apniva/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, Empty, ErrorBlock, LoadingBlock, Select, Textarea } from "./ui";

type Emergency = { id: string; referenceCode: string; category: string; description: string; status: string; events: { note: string; createdAt: string }[] };

export function EmergencyBoard() {
  const client = useQueryClient();
  const list = useQuery({ queryKey: ["emergencies"], queryFn: () => api<{ items: Emergency[]; disclaimer: string }>("/emergencies") });
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("ACKNOWLEDGED");
  const [error, setError] = useState("");
  const update = useMutation({
    mutationFn: (id: string) => api(`/emergencies/${id}`, { method: "POST", body: JSON.stringify({ status, note }) }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["emergencies"] }),
    onError: (err: Error) => setError(err.message),
  });
  if (list.isLoading) return <LoadingBlock />;
  if (list.isError) return <ErrorBlock message={list.error.message} onRetry={() => list.refetch()} />;
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl text-navy-900">Emergencies</h1>
      <Card className="bg-cream text-sm">{list.data?.disclaimer || EMERGENCY_DISCLAIMER}</Card>
      {list.data?.items.length ? list.data.items.map((item) => (
        <Card key={item.id} className="space-y-2">
          <p className="font-semibold">{item.referenceCode} · {item.category.replaceAll("_", " ")}</p>
          <p className="text-sm">{item.description}</p>
          <p className="text-xs uppercase text-slate-500">{item.status}</p>
          {item.events.map((event) => <p key={event.createdAt} className="text-sm text-slate-600">{event.note}</p>)}
          {item.status !== "CLOSED" ? (
            <div className="grid gap-2 md:grid-cols-[180px_1fr_auto]">
              <Select value={status} onChange={(event) => setStatus(event.target.value)}><option value="ACKNOWLEDGED">Acknowledged</option><option value="ASSIGNED">Assigned</option><option value="IN_PROGRESS">In progress</option><option value="RESOLVED">Resolved</option><option value="CLOSED">Closed</option></Select>
              <Textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="What was done" />
              <Button disabled={note.trim().length < 2 || update.isPending} onClick={() => update.mutate(item.id)}>Update</Button>
            </div>
          ) : null}
        </Card>
      )) : <Empty title="No emergencies" body="Open incidents for the families you can see will appear here." />}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
