"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, Empty, ErrorBlock, Field, Input, LoadingBlock, Textarea } from "@/components/ui";

type Ticket = { id: string; number: string; subject: string; status: string; messages: { id: string; body: string; author: { displayName: string } }[] };

export function SupportBoard({ staff = false }: { staff?: boolean }) {
  const client = useQueryClient();
  const tickets = useQuery({ queryKey: ["tickets"], queryFn: () => api<{ items: Ticket[] }>("/support/tickets") });
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [reply, setReply] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const refresh = () => client.invalidateQueries({ queryKey: ["tickets"] });
  const create = useMutation({
    mutationFn: () => api("/support/tickets", { method: "POST", body: JSON.stringify({ subject, description, priority: "NORMAL" }) }),
    onSuccess: () => { setSubject(""); setDescription(""); refresh(); },
    onError: (err: Error) => setError(err.message),
  });
  const close = useMutation({
    mutationFn: (id: string) => api(`/support/tickets/${id}/status`, { method: "POST", body: JSON.stringify({ status: "RESOLVED" }) }),
    onSuccess: refresh,
    onError: (err: Error) => setError(err.message),
  });
  const message = useMutation({
    mutationFn: (id: string) => api(`/support/tickets/${id}/messages`, { method: "POST", body: JSON.stringify({ body: reply[id] }) }),
    onSuccess: () => refresh(),
    onError: (err: Error) => setError(err.message),
  });
  if (tickets.isLoading) return <LoadingBlock />;
  if (tickets.isError) return <ErrorBlock message={tickets.error.message} onRetry={() => tickets.refetch()} />;
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl text-navy-900">Support</h1>
      {tickets.data?.items.length ? tickets.data.items.map((ticket) => (
        <Card key={ticket.id} className="space-y-2">
          <p className="font-semibold">{ticket.number} · {ticket.subject}</p>
          <p className="text-xs uppercase text-slate-500">{ticket.status}</p>
          {staff && ticket.status !== "RESOLVED" && ticket.status !== "CLOSED" ? <Button variant="ghost" onClick={() => close.mutate(ticket.id)}>Mark resolved</Button> : null}
          {ticket.messages.map((item) => <p key={item.id} className="text-sm"><span className="font-medium">{item.author.displayName}:</span> {item.body}</p>)}
          <div className="flex gap-2">
            <Input value={reply[ticket.id] || ""} onChange={(event) => setReply({ ...reply, [ticket.id]: event.target.value })} placeholder="Reply" />
            <Button variant="navy" onClick={() => message.mutate(ticket.id)}>Send</Button>
          </div>
        </Card>
      )) : <Empty title="No tickets" body="Write to us if a visit, a payment, or a provider needs a second look." />}
      <Card className="space-y-3">
        <Field label="Subject"><Input value={subject} onChange={(event) => setSubject(event.target.value)} /></Field>
        <Field label="What happened?"><Textarea value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button disabled={create.isPending || subject.trim().length < 4} onClick={() => create.mutate()}>Open ticket</Button>
      </Card>
    </div>
  );
}
