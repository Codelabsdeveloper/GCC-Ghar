export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

const base = () => process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";

let refreshing: Promise<boolean> | null = null;

export function accessToken() {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem("apniva_access");
}

export function saveSession(token: string) {
  sessionStorage.setItem("apniva_access", token);
}

export function clearSession() {
  sessionStorage.removeItem("apniva_access");
}

async function refresh(): Promise<boolean> {
  const response = await fetch(`${base()}/auth/refresh`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: "{}" });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.success) return false;
  saveSession(body.data.accessToken);
  return true;
}

export async function api<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const token = accessToken();
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${base()}${path}`, { ...init, headers, credentials: "include" });
  if (response.status === 401 && retry && token) {
    refreshing ||= refresh().finally(() => { refreshing = null; });
    if (await refreshing) return api<T>(path, init, false);
    clearSession();
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || body?.success === false) {
    throw new ApiError(body?.error?.message || "Something went wrong. Please try again.", response.status, body?.error?.code);
  }
  return body.data as T;
}
