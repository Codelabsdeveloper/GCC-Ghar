"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button, Card, Empty, ErrorBlock, LoadingBlock } from "@/components/ui";

type Provider = { id: string; businessName: string; verificationStatus: string; user: { displayName: string; email: string | null; phone: string | null }; documents: { id: string; type: string; fileName: string }[] };

export default function AdminProviders() {
  const client = useQueryClient();
  const list = useQuery({ queryKey: ["admin-providers"], queryFn: () => api<{ items: Provider[] }>("/admin/providers") });
  const review = useMutation({
    mutationFn: (payload: { id: string; status: "VERIFIED" | "REJECTED" }) => api(`/admin/providers/${payload.id}/review`, { method: "POST", body: JSON.stringify(payload) }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin-providers"] }),
  });
  if (list.isLoading) return <LoadingBlock />;
  if (list.isError) return <ErrorBlock message={list.error.message} onRetry={() => list.refetch()} />;
  return (
    <div className="space-y-3">
      <h1 className="font-display text-4xl text-navy-900">Providers</h1>
      {list.data?.items.length ? list.data.items.map((provider) => (
        <Card key={provider.id} className="space-y-2">
          <p className="font-semibold">{provider.businessName}</p>
          <p className="text-sm text-slate-600">{provider.user.displayName} · {provider.user.phone} · {provider.verificationStatus}</p>
          <p className="text-sm">Documents: {provider.documents.map((doc) => doc.fileName).join(", ") || "none uploaded"}</p>
          <div className="flex gap-2">
            <Button onClick={() => review.mutate({ id: provider.id, status: "VERIFIED" })}>Verify</Button>
            <Button variant="danger" onClick={() => review.mutate({ id: provider.id, status: "REJECTED" })}>Reject</Button>
          </div>
        </Card>
      )) : <Empty title="No providers" body="Provider accounts appear here after registration or after an administrator creates one." />}
      {review.error ? <p className="text-sm text-danger">{review.error.message}</p> : null}
    </div>
  );
}
