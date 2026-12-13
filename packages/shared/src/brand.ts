export type Brand = {
  name: string;
  tagline: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    text: string;
    success: string;
    error: string;
  };
};

const defaults = {
  name: "APNIVA",
  tagline: "Wherever You Are, We're There at Home.",
};

export const brandColors = {
  primary: "#17365D",
  secondary: "#FF8C00",
  accent: "#FFF8EF",
  background: "#F7F9FC",
  text: "#1F2937",
  success: "#198754",
  error: "#DC3545",
} as const;

export function resolveBrand(env: {
  BRAND_NAME?: string;
  BRAND_TAGLINE?: string;
  NEXT_PUBLIC_BRAND_NAME?: string;
  NEXT_PUBLIC_BRAND_TAGLINE?: string;
} = {}): Brand {
  const name =
    env.NEXT_PUBLIC_BRAND_NAME ||
    env.BRAND_NAME ||
    defaults.name;
  const tagline =
    env.NEXT_PUBLIC_BRAND_TAGLINE ||
    env.BRAND_TAGLINE ||
    defaults.tagline;
  return { name, tagline, colors: brandColors };
}
