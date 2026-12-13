import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display" });
const sans = Outfit({ subsets: ["latin"], variable: "--font-sans" });

const brand = process.env.NEXT_PUBLIC_BRAND_NAME || "APNIVA";
const tagline = process.env.NEXT_PUBLIC_BRAND_TAGLINE || "Wherever You Are, We're There at Home.";

export const metadata: Metadata = {
  title: `${brand} — ${tagline}`,
  description: "Manage your home, parents, property, and local responsibilities in India from wherever you live.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${sans.variable} font-sans text-ink antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
