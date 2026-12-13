"use client";

import { homeFor } from "@apniva/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "@apniva/shared";
import { useForm } from "react-hook-form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { z } from "zod";
import { api, saveSession } from "@/lib/api";
import { BrandMark, Button, Card, Field, Input } from "@/components/ui";

type Login = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const form = useForm<Login>({ resolver: zodResolver(loginSchema) });
  const [error, setError] = useState("");
  const [mfaToken, setMfaToken] = useState("");
  const [code, setCode] = useState("");

  async function finish(accessToken: string) {
    saveSession(accessToken);
    const me = await api<{ permissions: string[] }>("/auth/me");
    router.push(homeFor(me.permissions));
  }

  async function onSubmit(values: Login) {
    setError("");
    try {
      const result = await api<{ accessToken?: string; mfaRequired?: boolean; mfaToken?: string }>("/auth/login", { method: "POST", body: JSON.stringify(values) });
      if (result.mfaRequired && result.mfaToken) {
        setMfaToken(result.mfaToken);
        return;
      }
      if (result.accessToken) await finish(result.accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    }
  }

  async function confirmMfa() {
    setError("");
    try {
      const result = await api<{ accessToken: string }>("/auth/mfa", { method: "POST", body: JSON.stringify({ mfaToken, code }) });
      await finish(result.accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That code was not accepted.");
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5">
      <BrandMark />
      <h1 className="mt-4 font-display text-4xl text-navy-900">Welcome back</h1>
      <p className="mt-2 text-sm text-slate-600">Sign in with the email or mobile number on your account.</p>
      <Card className="mt-6">
        {mfaToken ? (
          <div className="space-y-4">
            <Field label="Authenticator code"><Input inputMode="numeric" value={code} onChange={(event) => setCode(event.target.value)} placeholder="6-digit code" /></Field>
            <Button className="w-full" onClick={confirmMfa}>Continue</Button>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <Field label="Email or mobile"><Input {...form.register("identifier")} placeholder="you@email.com or +971…" /></Field>
            <Field label="Password"><Input type="password" {...form.register("password")} /></Field>
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            <Button className="w-full" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Signing in…" : "Sign in"}</Button>
          </form>
        )}
        <p className="mt-4 text-sm text-slate-600">New here? <Link className="font-semibold text-navy-800" href="/register">Create an account</Link></p>
      </Card>
    </main>
  );
}
