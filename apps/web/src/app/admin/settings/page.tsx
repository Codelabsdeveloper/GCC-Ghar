"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, ErrorBlock, Field, Input, LoadingBlock, Select, Textarea } from "@/components/ui";

export default function SettingsPage() {
  const client = useQueryClient();
  const settings = useQuery({ queryKey: ["settings"], queryFn: () => api<{ items: { key: string; value: unknown }[] }>("/admin/settings") });
  const roles = useQuery({ queryKey: ["roles"], queryFn: () => api<{ items: { code: string; name: string; permissions: string[] }[] }>("/admin/roles") });
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [staff, setStaff] = useState({ displayName: "", email: "", phone: "+91", password: "", role: "RELATIONSHIP_MANAGER" });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const save = useMutation({
    mutationFn: (key: string) => api(`/admin/settings/${encodeURIComponent(key)}`, { method: "PUT", body: JSON.stringify({ value: JSON.parse(drafts[key] ?? JSON.stringify(settings.data?.items.find((item) => item.key === key)?.value)) }) }),
    onSuccess: () => { setMessage("Setting saved."); client.invalidateQueries({ queryKey: ["settings"] }); },
    onError: (err: Error) => setError(err.message),
  });
  const create = useMutation({
    mutationFn: () => api("/admin/users", { method: "POST", body: JSON.stringify(staff) }),
    onSuccess: () => setMessage("Staff account created. They must change the temporary password on first sign-in."),
    onError: (err: Error) => setError(err.message),
  });
  if (settings.isLoading) return <LoadingBlock />;
  if (settings.isError) return <ErrorBlock message={settings.error.message} onRetry={() => settings.refetch()} />;
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl text-navy-900">Settings</h1>
      {settings.data?.items.map((item) => (
        <Card key={item.key} className="space-y-2">
          <p className="font-semibold">{item.key}</p>
          <Textarea value={drafts[item.key] ?? JSON.stringify(item.value, null, 2)} onChange={(event) => setDrafts({ ...drafts, [item.key]: event.target.value })} />
          <Button variant="navy" onClick={() => save.mutate(item.key)}>Save</Button>
        </Card>
      ))}
      <Card className="space-y-3">
        <h2 className="font-display text-2xl">Create a staff account</h2>
        <Field label="Name"><Input value={staff.displayName} onChange={(event) => setStaff({ ...staff, displayName: event.target.value })} /></Field>
        <Field label="Email"><Input value={staff.email} onChange={(event) => setStaff({ ...staff, email: event.target.value })} /></Field>
        <Field label="Mobile"><Input value={staff.phone} onChange={(event) => setStaff({ ...staff, phone: event.target.value })} /></Field>
        <Field label="Temporary password"><Input type="password" value={staff.password} onChange={(event) => setStaff({ ...staff, password: event.target.value })} /></Field>
        <Field label="Role"><Select value={staff.role} onChange={(event) => setStaff({ ...staff, role: event.target.value })}>{roles.data?.items.filter((role) => ["RELATIONSHIP_MANAGER", "OPERATIONS", "ADMIN", "PROVIDER"].includes(role.code)).map((role) => <option key={role.code} value={role.code}>{role.name}</option>)}</Select></Field>
        <Button onClick={() => create.mutate()}>Create account</Button>
      </Card>
      {message ? <p className="text-sm text-navy-800">{message}</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
