"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Card, ErrorBlock, Field, Input, LoadingBlock } from "@/components/ui";

type Prefs = { emailEnabled: boolean; smsEnabled: boolean; whatsappEnabled: boolean; pushEnabled: boolean; inAppEnabled: boolean; disabledEvents: string[] };

export default function AccountPage() {
  const client = useQueryClient();
  const sessions = useQuery({ queryKey: ["sessions"], queryFn: () => api<{ items: { id: string; userAgent: string | null; current: boolean; lastUsedAt: string }[] }>("/auth/sessions") });
  const prefs = useQuery({ queryKey: ["prefs"], queryFn: () => api<Prefs>("/notifications/preferences") });
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const change = useMutation({
    mutationFn: () => api("/auth/password/change", { method: "POST", body: JSON.stringify({ currentPassword, nextPassword }) }),
    onSuccess: () => { setMessage("Password updated. Other devices stay signed in until you revoke them."); setCurrentPassword(""); setNextPassword(""); },
    onError: (err: Error) => setError(err.message),
  });
  const revoke = useMutation({
    mutationFn: (id: string) => api(`/auth/sessions/${id}`, { method: "DELETE" }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["sessions"] }),
    onError: (err: Error) => setError(err.message),
  });
  const savePrefs = useMutation({
    mutationFn: (next: Prefs) => api("/notifications/preferences", { method: "PUT", body: JSON.stringify(next) }),
    onSuccess: () => { setMessage("Notification choices saved. Security codes and emergencies still reach you in the app."); client.invalidateQueries({ queryKey: ["prefs"] }); },
    onError: (err: Error) => setError(err.message),
  });
  if (sessions.isLoading || prefs.isLoading) return <LoadingBlock />;
  if (sessions.isError) return <ErrorBlock message={sessions.error.message} onRetry={() => sessions.refetch()} />;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="font-display text-4xl text-navy-900">Account</h1>
      <Card className="space-y-3">
        <h2 className="font-display text-2xl">Password</h2>
        <Field label="Current password"><Input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></Field>
        <Field label="New password" hint="At least 10 characters, with a letter and a number."><Input type="password" value={nextPassword} onChange={(event) => setNextPassword(event.target.value)} /></Field>
        <Button disabled={change.isPending} onClick={() => change.mutate()}>Update password</Button>
      </Card>
      <Card className="space-y-2">
        <h2 className="font-display text-2xl">Devices</h2>
        {sessions.data?.items.map((session) => (
          <div key={session.id} className="flex items-center justify-between gap-3 text-sm">
            <span>{session.current ? "This device" : session.userAgent || "Unknown device"}</span>
            {session.current ? null : <Button variant="ghost" onClick={() => revoke.mutate(session.id)}>Sign out</Button>}
          </div>
        ))}
      </Card>
      {prefs.data ? (
        <Card className="space-y-2 text-sm">
          <h2 className="font-display text-2xl">Messages</h2>
          <p className="text-slate-600">Email, SMS, WhatsApp, and push are sent only when those channels are configured. Turning one off records your choice.</p>
          {(["emailEnabled", "smsEnabled", "whatsappEnabled", "pushEnabled", "inAppEnabled"] as const).map((key) => (
            <label key={key} className="flex gap-2">
              <input type="checkbox" checked={prefs.data?.[key] || false} onChange={(event) => savePrefs.mutate({ ...prefs.data!, [key]: event.target.checked })} />
              {key.replace("Enabled", "")}
            </label>
          ))}
        </Card>
      ) : null}
      {message ? <p className="text-sm text-navy-800">{message}</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
