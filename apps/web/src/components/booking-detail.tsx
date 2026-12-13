"use client";

import { BOOKING_STATUS_LABELS, bookingStatusTone, formatDateTime, type BookingStatus } from "@apniva/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { useToast } from "@/app/providers";
import { Badge, Button, Card, Empty, ErrorBlock, Field, Input, LoadingBlock, Select, Textarea } from "./ui";

type Booking = {
  id: string;
  referenceCode: string;
  status: BookingStatus;
  description: string;
  currency: string;
  scheduledFor: string | null;
  completionReport: string | null;
  service: { id: string; name: string };
  property: { name: string; line1: string; city: string; accessInstructions: string | null } | null;
  customer: { fullName: string; phone?: string | null };
  provider: { displayName: string } | null;
  coordinator: { displayName: string; phone: string | null; email: string | null } | null;
  quotation: { status: string; total: string; tax: string; subtotal: string; currency: string; notes: string | null; lines: { description: string; quantity: number; unitPrice: string }[] } | null;
  history: { from: string | null; to: string; note: string | null; at: string; actor: string }[];
  allowedActions: BookingStatus[];
};

const labels: Partial<Record<BookingStatus, string>> = {
  UNDER_REVIEW: "Start review",
  QUOTATION_PENDING: "Ask for changes",
  APPROVED: "Approve",
  PROVIDER_ASSIGNED: "Assign provider",
  SCHEDULED: "Schedule",
  IN_PROGRESS: "Check in",
  AWAITING_CUSTOMER_CONFIRMATION: "Submit completion",
  COMPLETED: "Confirm completion",
  CANCELLED: "Cancel",
  DISPUTED: "Raise a dispute",
  REJECTED: "Reject",
};

export function BookingDetail({ id }: { id: string }) {
  const toast = useToast();
  const client = useQueryClient();
  const booking = useQuery({ queryKey: ["booking", id], queryFn: () => api<Booking>(`/bookings/${id}`) });
  const providers = useQuery({
    queryKey: ["providers", booking.data?.service.id],
    enabled: Boolean(booking.data?.allowedActions.includes("PROVIDER_ASSIGNED")),
    queryFn: () => api<{ items: { id: string; businessName: string; cities: string[] }[] }>(`/bookings/providers/available?serviceId=${booking.data?.service.id}`),
  });
  const [note, setNote] = useState("");
  const [providerId, setProviderId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [report, setReport] = useState("");
  const [line, setLine] = useState("Site visit and labour");
  const [price, setPrice] = useState("1500.00");
  const quote = useMutation({
    mutationFn: () => api(`/bookings/${id}/quotations`, { method: "POST", body: JSON.stringify({ validDays: 7, lines: [{ description: line, quantity: 1, unitPrice: price }] }) }),
    onSuccess: () => { toast("Quotation sent."); client.invalidateQueries({ queryKey: ["booking", id] }); },
    onError: (error: Error) => toast(error.message),
  });
  const act = useMutation({
    mutationFn: (to: BookingStatus) => api(`/bookings/${id}/transition`, { method: "POST", body: JSON.stringify({ to, note, providerId: providerId || undefined, scheduledDate: date || undefined, scheduledTime: time || undefined, report: report || undefined }) }),
    onSuccess: () => {
      toast("Request updated.");
      client.invalidateQueries({ queryKey: ["booking", id] });
    },
    onError: (error: Error) => toast(error.message),
  });

  if (booking.isLoading) return <LoadingBlock />;
  if (booking.isError || !booking.data) return <ErrorBlock message={booking.error?.message || "Missing request"} onRetry={() => booking.refetch()} />;
  const item = booking.data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{item.referenceCode}</p>
          <h1 className="font-display text-4xl text-navy-900">{item.service.name}</h1>
        </div>
        <Badge tone={bookingStatusTone(item.status)}>{BOOKING_STATUS_LABELS[item.status]}</Badge>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.4fr_.8fr]">
        <Card>
          <p className="text-sm leading-6 text-slate-700">{item.description}</p>
          {item.property ? <p className="mt-4 text-sm"><span className="font-semibold">{item.property.name}.</span> {item.property.line1}, {item.property.city}</p> : null}
          {item.property?.accessInstructions ? <p className="mt-2 text-sm text-slate-600">Access: {item.property.accessInstructions}</p> : null}
          {item.scheduledFor ? <p className="mt-3 text-sm">Scheduled {formatDateTime(item.scheduledFor, "Asia/Kolkata")}</p> : null}
          {item.completionReport ? <p className="mt-4 rounded-2xl bg-cream p-3 text-sm">{item.completionReport}</p> : null}
          {item.quotation ? (
            <div className="mt-5 border-t border-line pt-4">
              <p className="font-semibold text-navy-900">Quotation · {item.quotation.currency} {item.quotation.total}</p>
              <ul className="mt-2 text-sm text-slate-600">{item.quotation.lines.map((line) => <li key={line.description}>{line.description} × {line.quantity} · {line.unitPrice}</li>)}</ul>
              <p className="mt-2 text-xs text-slate-500">Tax {item.quotation.tax}. {item.quotation.notes}</p>
            </div>
          ) : <p className="mt-4 text-sm text-slate-500">A quotation has not been sent yet.</p>}
        </Card>
        <div className="space-y-4">
          <Card>
            <p className="text-sm text-slate-500">Customer</p>
            <p className="font-semibold">{item.customer.fullName}</p>
            <p className="mt-3 text-sm text-slate-500">Coordinator</p>
            <p className="font-semibold">{item.coordinator?.displayName || "Not assigned yet"}</p>
            {item.coordinator?.phone ? <p className="text-sm">{item.coordinator.phone}</p> : null}
            <p className="mt-3 text-sm text-slate-500">Provider</p>
            <p className="font-semibold">{item.provider?.displayName || "Waiting for assignment"}</p>
          </Card>
          {["SUBMITTED", "UNDER_REVIEW", "QUOTATION_PENDING"].includes(item.status) && item.allowedActions.includes("AWAITING_CUSTOMER_APPROVAL") ? (
            <Card className="space-y-3">
              <h2 className="font-semibold">Send a quotation</h2>
              <Field label="Line"><Input value={line} onChange={(event) => setLine(event.target.value)} /></Field>
              <Field label="Amount (INR)"><Input value={price} onChange={(event) => setPrice(event.target.value)} /></Field>
              <Button onClick={() => quote.mutate()} disabled={quote.isPending}>Send quotation</Button>
            </Card>
          ) : null}
          {item.allowedActions.filter((action) => action !== "AWAITING_CUSTOMER_APPROVAL").length ? (
            <Card className="space-y-3">
              <Field label="Note"><Textarea value={note} onChange={(event) => setNote(event.target.value)} /></Field>
              {item.allowedActions.includes("PROVIDER_ASSIGNED") ? (
                <Field label="Verified provider">
                  <Select value={providerId} onChange={(event) => setProviderId(event.target.value)}>
                    <option value="">Choose</option>
                    {providers.data?.items.map((provider) => <option key={provider.id} value={provider.id}>{provider.businessName} · {provider.cities.join(", ")}</option>)}
                  </Select>
                </Field>
              ) : null}
              {item.allowedActions.includes("SCHEDULED") ? (
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Date"><Input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
                  <Field label="Time"><Input type="time" value={time} onChange={(event) => setTime(event.target.value)} /></Field>
                </div>
              ) : null}
              {item.allowedActions.includes("AWAITING_CUSTOMER_CONFIRMATION") ? <Field label="Completion report"><Textarea value={report} onChange={(event) => setReport(event.target.value)} /></Field> : null}
              <div className="flex flex-wrap gap-2">
                {item.allowedActions.filter((action) => action !== "AWAITING_CUSTOMER_APPROVAL").map((action) => (
                  <Button key={action} variant={action === "CANCELLED" || action === "DISPUTED" ? "danger" : "primary"} onClick={() => act.mutate(action)} disabled={act.isPending}>
                    {labels[action] || action}
                  </Button>
                ))}
              </div>
            </Card>
          ) : <Empty title="No actions" body="Nothing can be changed from this status with your access." />}
          <Card>
            <h2 className="font-semibold text-navy-900">History</h2>
            <ol className="mt-3 space-y-3 text-sm">
              {item.history.map((entry, index) => (
                <li key={`${entry.at}-${index}`}>
                  <p className="font-medium">{entry.actor} · {BOOKING_STATUS_LABELS[entry.to as BookingStatus] || entry.to}</p>
                  <p className="text-slate-500">{entry.note}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
