"use client";

import { clsx } from "clsx";
import { AlertCircle, Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export function BrandMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <rect width="40" height="40" rx="12" fill="#17365D" />
      <path d="M8 21.5 20 11l12 10.5" fill="none" stroke="#FF8C00" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M14 20.5V30h12v-9.5" fill="none" stroke="#FFF8EF" strokeWidth="2" />
      <circle cx="26.5" cy="14" r="2" fill="#FF8C00" />
    </svg>
  );
}

export function Button({
  variant = "primary",
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "navy" | "ghost" | "danger" }) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-orange text-white shadow-sm hover:bg-orange-dark",
        variant === "navy" && "bg-navy-800 text-white hover:bg-navy-900",
        variant === "ghost" && "border border-line bg-white text-navy-800 hover:bg-cream",
        variant === "danger" && "bg-danger text-white hover:opacity-90",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={clsx("rounded-card border border-white/70 bg-white p-5 shadow-card", className)}>{children}</section>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5 text-sm">
      <span className="font-medium text-navy-900">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

const control = "w-full rounded-xl border border-line bg-white px-3 py-3 text-sm outline-none ring-orange/30 focus:border-navy-800 focus:ring-4";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={clsx(control, className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={clsx(control, className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={clsx(control, "min-h-28", className)} {...props} />;
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "info" | "warning" | "success" | "danger"; children: ReactNode }) {
  return (
    <span
      className={clsx(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold",
        tone === "neutral" && "bg-slate-100 text-slate-600",
        tone === "info" && "bg-navy-50 text-navy-800",
        tone === "warning" && "bg-orange/15 text-orange-dark",
        tone === "success" && "bg-emerald-50 text-success",
        tone === "danger" && "bg-red-50 text-danger",
      )}
    >
      {children}
    </span>
  );
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <Card className="text-center">
      <h3 className="font-display text-2xl text-navy-900">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </Card>
  );
}

export function LoadingBlock() {
  return (
    <div className="space-y-3" aria-busy>
      <div className="h-28 animate-pulse rounded-card bg-white" />
      <div className="h-28 animate-pulse rounded-card bg-white" />
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card className="flex items-start gap-3">
      <AlertCircle className="mt-0.5 text-danger" />
      <div>
        <p className="font-medium text-navy-900">We could not load this.</p>
        <p className="mt-1 text-sm text-slate-600">{message}</p>
        {onRetry ? <Button className="mt-3" variant="ghost" onClick={onRetry}>Try again</Button> : null}
      </div>
    </Card>
  );
}

export function Spinner() {
  return <Loader2 className="h-4 w-4 animate-spin" />;
}
