"use client";

import { homeFor, translate, visibleNav, type Portal } from "@apniva/shared";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Briefcase, Building2, Calendar, CreditCard, Heart, Home, KeyRound, LayoutGrid, LifeBuoy, LogOut, MapPin, Settings, Shield, User, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { api, clearSession } from "@/lib/api";
import { BrandMark } from "./ui";

const icons = { home: Home, building: Building2, users: Users, grid: LayoutGrid, calendar: Calendar, map: MapPin, heart: Heart, briefcase: Briefcase, key: KeyRound, card: CreditCard, life: LifeBuoy, alert: AlertTriangle, user: User, settings: Settings, shield: Shield };

type Me = { displayName: string; permissions: string[]; locale: string; customer?: { fullName: string } | null };

export function Shell({ portal, children }: { portal: Portal; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/auth/me") });
  const permissions = me.data?.permissions || [];
  const items = me.data ? visibleNav(portal, permissions) : [];
  const brand = process.env.NEXT_PUBLIC_BRAND_NAME || "APNIVA";

  async function signOut() {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    clearSession();
    router.push("/login");
  }

  return (
    <div className="min-h-screen md:grid md:grid-cols-[260px_1fr]">
      <aside className="hidden bg-navy-800 text-cream md:flex md:flex-col">
        <Link href={homeFor(permissions)} className="flex items-center gap-3 px-5 py-6">
          <BrandMark />
          <span>
            <span className="block font-display text-xl leading-none">{brand}</span>
            <span className="text-xs text-white/70">At home, from anywhere</span>
          </span>
        </Link>
        <nav className="flex-1 space-y-1 px-3">
          {items.map((item) => {
            const Icon = icons[item.icon as keyof typeof icons] || Home;
            const active = item.href.split("/").length === 2 ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link key={item.href} href={item.href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${active ? "bg-white/10 text-white" : "text-white/75 hover:bg-white/5"}`}>
                <Icon className="h-4 w-4" />
                <span className={active ? "border-l-2 border-orange pl-2" : ""}>{translate(me.data?.locale, `nav.${item.label.toLowerCase()}`, item.label)}</span>
              </Link>
            );
          })}
        </nav>
        <button onClick={signOut} className="m-3 flex items-center gap-2 rounded-xl px-3 py-3 text-left text-sm text-white/80 hover:bg-white/5">
          <LogOut className="h-4 w-4" /> {translate(me.data?.locale, "auth.signOut", "Sign out")}
        </button>
      </aside>
      <div>
        <header className="flex items-center justify-between border-b border-line bg-white/80 px-4 py-3 backdrop-blur md:px-8">
          <div className="md:hidden"><BrandMark className="h-9 w-9" /></div>
          <p className="font-display text-lg text-navy-900">{me.data?.customer?.fullName || me.data?.displayName || brand}</p>
          <Link href={portal === "customer" ? "/app/emergency" : portal === "manager" ? "/manage/emergencies" : portal === "admin" ? "/admin/emergencies" : homeFor(permissions)} className="rounded-full bg-orange px-3 py-1.5 text-xs font-semibold text-white">{portal === "provider" ? "Home" : "Emergency"}</Link>
        </header>
        <main className="px-4 py-6 pb-24 md:px-8 md:pb-10">{children}</main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-line bg-white px-2 py-2 md:hidden">
        {items.slice(0, 5).map((item) => {
          const Icon = icons[item.icon as keyof typeof icons] || Home;
          return <Link key={item.href} href={item.href} className="flex flex-col items-center text-[11px] text-navy-800"><Icon className="h-4 w-4" />{item.label}</Link>;
        })}
      </nav>
    </div>
  );
}
