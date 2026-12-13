"use client";

import { homeFor } from "@apniva/shared";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, saveSession } from "@/lib/api";

export default function LoginCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Finishing sign-in…");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("accessToken");
    window.history.replaceState({}, "", "/login/callback");
    if (!token) {
      setMessage("This sign-in link is missing a session. Start again from the login page.");
      return;
    }
    saveSession(token);
    api<{ permissions: string[] }>("/auth/me")
      .then((me) => router.replace(homeFor(me.permissions)))
      .catch(() => setMessage("The session could not be confirmed. Sign in with your password."));
  }, [router]);

  return <main className="mx-auto max-w-md px-5 py-16 text-sm text-slate-600">{message}</main>;
}
