"use client";

import { formatDateTime } from "@apniva/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, Empty, ErrorBlock, LoadingBlock } from "@/components/ui";

export default function AuditPage() {
  const log = useQuery({
    queryKey: ["audit"],
    queryFn: () => api<{ items: { id: string; action: string; entityType: string; entityId: string; createdAt: string; actor: { displayName: string } | null }[] }>("/admin/audit"),
  });
  if (log.isLoading) return <LoadingBlock />;
  if (log.isError) return <ErrorBlock message={log.error.message} onRetry={() => log.refetch()} />;
  if (!log.data?.items.length) return <Empty title="No audit events" body="Sensitive actions are recorded here without medical notes or secrets." />;
  return (
    <div className="space-y-3">
      <h1 className="font-display text-4xl text-navy-900">Audit</h1>
      {log.data.items.map((item) => (
        <Card key={item.id}>
          <p className="font-semibold">{item.action}</p>
          <p className="text-sm text-slate-600">{item.actor?.displayName || "System"} · {item.entityType} · {formatDateTime(item.createdAt, "Asia/Kolkata")}</p>
        </Card>
      ))}
    </div>
  );
}
