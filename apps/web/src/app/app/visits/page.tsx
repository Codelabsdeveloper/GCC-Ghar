"use client";

import { formatDateTime } from "@apniva/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, Empty, ErrorBlock, LoadingBlock } from "@/components/ui";

type Visit = {
  id: string;
  status: string;
  scheduledStart: string;
  billable: boolean;
  familyMember: { fullName: string } | null;
  property: { name: string } | null;
  assignee: { displayName: string } | null;
  reports: { customerSummary: string }[];
};

export default function VisitsPage() {
  const visits = useQuery({ queryKey: ["visits"], queryFn: () => api<{ items: Visit[] }>("/visits?pageSize=50") });
  if (visits.isLoading) return <LoadingBlock />;
  if (visits.isError) return <ErrorBlock message={visits.error.message} onRetry={() => visits.refetch()} />;
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl text-navy-900">Visits</h1>
      <p className="text-sm text-slate-600">Your relationship manager schedules visits. A visit over your plan limit is marked billable. It is not blocked.</p>
      {visits.data?.items.length ? visits.data.items.map((visit) => (
        <Card key={visit.id}>
          <p className="font-semibold">{visit.familyMember?.fullName || visit.property?.name || "Visit"}</p>
          <p className="text-sm text-slate-600">{formatDateTime(visit.scheduledStart, "Asia/Kolkata")} · {visit.status.replaceAll("_", " ").toLowerCase()}{visit.billable ? " · billable" : ""}</p>
          <p className="text-sm">With {visit.assignee?.displayName || "an assigned person"}</p>
          {visit.reports[0] ? <p className="mt-3 rounded-2xl bg-cream p-3 text-sm">{visit.reports[0].customerSummary}</p> : null}
        </Card>
      )) : <Empty title="No visits yet" body="When a visit is scheduled for a parent or a property, the report will land here." />}
    </div>
  );
}
