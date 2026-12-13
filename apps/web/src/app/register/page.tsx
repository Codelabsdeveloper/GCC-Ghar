"use client";

import { registerCustomerSchema } from "@apniva/shared";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "@/lib/api";
import { Button, Card, Field, Input, Select } from "@/components/ui";

const formSchema = registerCustomerSchema.omit({ phone: true, accountType: true }).extend({ localPhone: z.string().trim().min(6, "Enter the mobile number.").max(16) });
type Values = z.infer<typeof formSchema>;

export default function RegisterPage() {
  const config = useQuery({ queryKey: ["config"], queryFn: () => api<{ countries: { code: string; name: string; dialCode: string }[]; currencies: { code: string; name: string }[]; languages: { code: string; name: string }[] }>("/config/public") });
  const form = useForm<Values>({ resolver: zodResolver(formSchema), defaultValues: { preferredLanguage: "en", preferredCurrency: "INR", timezone: "Asia/Dubai", countryOfResidence: "AE" } });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const dial = config.data?.countries.find((country) => country.code === form.watch("countryOfResidence"))?.dialCode || "+971";

  async function onSubmit(values: Values) {
    setError("");
    const local = values.localPhone.replace(/[^\d]/g, "").replace(/^0+/, "");
    const phone = values.localPhone.startsWith("+") ? values.localPhone : `${dial}${local}`;
    try {
      const result = await api<{ verificationRequired: boolean; devCode?: string }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ ...values, accountType: "CUSTOMER", phone }),
      });
      setMessage(result.devCode
        ? `Account created. Development verification code: ${result.devCode}. Use it on the sign-in screen after requesting verification, or call verify with this code.`
        : "Account created. Enter the verification code we sent, then sign in.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-5 py-10">
      <h1 className="font-display text-4xl text-navy-900">Create your {process.env.NEXT_PUBLIC_BRAND_NAME || "APNIVA"} account</h1>
      <p className="mt-2 text-slate-600">Tell us where you live now, and the Indian city we should look after.</p>
      <Card className="mt-6">
        <form className="grid gap-4 md:grid-cols-2" onSubmit={form.handleSubmit(onSubmit)}>
          <Field label="Full name"><Input {...form.register("fullName")} /></Field>
          <Field label="Email"><Input type="email" {...form.register("email")} /></Field>
          <Field label="Country of residence">
            <Select {...form.register("countryOfResidence")}>{config.data?.countries.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}</Select>
          </Field>
          <Field label="Mobile" hint={`Saved as ${dial} plus your number.`}><Input {...form.register("localPhone")} placeholder="501234567" /></Field>
          <Field label="City of residence"><Input {...form.register("cityOfResidence")} placeholder="Dubai" /></Field>
          <Field label="Home city in India"><Input {...form.register("homeCity")} placeholder="Bengaluru" /></Field>
          <Field label="Language"><Select {...form.register("preferredLanguage")}>{config.data?.languages.map((language) => <option key={language.code} value={language.code}>{language.name}</option>)}</Select></Field>
          <Field label="Preferred currency"><Select {...form.register("preferredCurrency")}>{config.data?.currencies.map((currency) => <option key={currency.code} value={currency.code}>{currency.name}</option>)}</Select></Field>
          <Field label="Time zone"><Input {...form.register("timezone")} /></Field>
          <Field label="Password" hint="At least 10 characters, with a letter and a number."><Input type="password" {...form.register("password")} /></Field>
          {error ? <p className="text-sm text-danger md:col-span-2">{error}</p> : null}
          {message ? <p className="text-sm text-navy-800 md:col-span-2">{message}</p> : null}
          <Button className="md:col-span-2" disabled={form.formState.isSubmitting}>Create account</Button>
        </form>
        <p className="mt-4 text-sm">Already registered? <Link className="font-semibold" href="/login">Sign in</Link></p>
      </Card>
    </main>
  );
}
