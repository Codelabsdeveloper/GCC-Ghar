"use client";

import { formatMoney } from "@apniva/shared";
import { useQuery } from "@tanstack/react-query";
import { HeartHandshake, Home, ShieldCheck, Siren } from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";
import { BrandMark, Button, Card } from "@/components/ui";

const brand = process.env.NEXT_PUBLIC_BRAND_NAME || "APNIVA";
const tagline = process.env.NEXT_PUBLIC_BRAND_TAGLINE || "Wherever You Are, We're There at Home.";

const stories = [
  { icon: Home, title: "The house in Hyderabad", body: "Inspections, repairs, and a photo report before anyone starts work." },
  { icon: HeartHandshake, title: "Parents in Bengaluru", body: "Scheduled visits, medicine pickup, and a note you can read from Dubai." },
  { icon: ShieldCheck, title: "A tenant in Chennai", body: "Rent follow-ups and inspections, with you confirming when money is received." },
];

export default function HomePage() {
  const plans = useQuery({
    queryKey: ["plans"],
    queryFn: () => api<{ items: { id: string; name: string; description: string; price: string; currency: string; benefits: string[]; additionalChargeNote: string }[] }>("/subscriptions/plans"),
  });
  return (
    <div>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <div className="flex items-center gap-3">
          <BrandMark />
          <span className="font-display text-2xl text-navy-900">{brand}</span>
        </div>
        <div className="flex gap-2">
          <Link href="/login"><Button variant="ghost">Sign in</Button></Link>
          <Link href="/register"><Button>Create account</Button></Link>
        </div>
      </header>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-6 md:grid-cols-[1.1fr_.9fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-dark">For families living away from home</p>
          <h1 className="mt-3 font-display text-5xl leading-tight text-navy-900 md:text-6xl">{tagline}</h1>
          <p className="mt-5 max-w-xl text-lg text-slate-600">One account for the parents in one city, the house in another, and the office you are setting up. A local relationship manager stays accountable.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register"><Button>Start with your home city</Button></Link>
            <a href="#plans"><Button variant="ghost">See plans</Button></a>
          </div>
        </div>
        <Card className="bg-cream">
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">This week, from Dubai</p>
          <ul className="mt-4 space-y-4">
            {stories.map((story) => (
              <li key={story.title} className="flex gap-3">
                <story.icon className="mt-1 h-5 w-5 text-orange" />
                <div>
                  <p className="font-semibold text-navy-900">{story.title}</p>
                  <p className="text-sm text-slate-600">{story.body}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-5 flex items-start gap-2 text-xs text-slate-500"><Siren className="h-4 w-4 shrink-0" /> {brand} coordinates private help. It does not replace police, fire, or ambulance services.</p>
        </Card>
      </section>
      <section id="plans" className="mx-auto max-w-6xl px-5 pb-20">
        <h2 className="font-display text-3xl text-navy-900">Plans cover coordination. Work is quoted separately.</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {plans.isLoading ? <Card>Loading plans…</Card> : null}
          {plans.isError ? <Card>Plans could not be loaded. The catalogue is served by the API once the database is running.</Card> : null}
          {plans.data?.items.map((plan) => (
            <Card key={plan.id}>
              <h3 className="font-display text-2xl text-navy-900">{plan.name}</h3>
              <p className="mt-2 text-3xl font-semibold text-navy-800">{formatMoney(plan.price, plan.currency)}<span className="text-sm font-normal text-slate-500"> / month</span></p>
              <p className="mt-2 text-sm text-slate-600">{plan.description}</p>
              <ul className="mt-4 space-y-2 text-sm">{plan.benefits.map((benefit) => <li key={benefit}>• {benefit}</li>)}</ul>
              <p className="mt-4 text-xs text-slate-500">{plan.additionalChargeNote}</p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
