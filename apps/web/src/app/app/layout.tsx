"use client";

import type { ReactNode } from "react";
import { Shell } from "@/components/shell";

export default function CustomerLayout({ children }: { children: ReactNode }) {
  return <Shell portal="customer">{children}</Shell>;
}
