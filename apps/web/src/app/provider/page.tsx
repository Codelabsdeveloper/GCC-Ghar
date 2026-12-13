"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { BookingList } from "@/components/booking-list";
import { Card, ErrorBlock, LoadingBlock } from "@/components/ui";

export default function ProviderToday() {
  const profile = useQuery({ queryKey: ["provider-me"], queryFn: () => api<{ businessName: string; verificationStatus: string }>("/providers/me") });
  if (profile.isLoading) return <LoadingBlock />;
  if (profile.isError) return <ErrorBlock message={profile.error.message} onRetry={() => profile.refetch()} />;
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl text-navy-900">{profile.data?.businessName}</h1>
      <Card>
        <p className="text-sm text-slate-500">Verification</p>
        <p className="font-semibold">{profile.data?.verificationStatus.replaceAll("_", " ").toLowerCase()}</p>
        {profile.data?.verificationStatus !== "VERIFIED" ? <p className="mt-2 text-sm text-slate-600">Jobs that name a customer are available only after operations verifies your documents.</p> : null}
      </Card>
      <BookingList base="/provider/jobs" />
    </div>
  );
}
