"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

type Toast = { id: number; message: string };
const ToastContext = createContext<(message: string) => void>(() => undefined);

export function useToast() {
  return useContext(ToastContext);
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } }));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useMemo(() => (message: string) => {
    const id = Date.now();
    setToasts((current) => [...current, { id, message }]);
    setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), 4200);
  }, []);
  return (
    <QueryClientProvider client={client}>
      <ToastContext.Provider value={push}>
        {children}
        <div className="fixed bottom-4 right-4 z-50 space-y-2">
          {toasts.map((toast) => (
            <div key={toast.id} className="max-w-sm rounded-2xl bg-navy-900 px-4 py-3 text-sm text-white shadow-card">{toast.message}</div>
          ))}
        </div>
      </ToastContext.Provider>
    </QueryClientProvider>
  );
}
