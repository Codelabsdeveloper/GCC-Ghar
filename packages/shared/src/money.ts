export function toMinor(amount: string | number): number {
  const raw = String(amount).trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(raw)) {
    throw new Error("Amount must be a number with up to two decimal places.");
  }
  const negative = raw.startsWith("-");
  const [whole, frac = ""] = raw.replace("-", "").split(".");
  const minor = Number(whole) * 100 + Number((frac + "00").slice(0, 2));
  return negative ? -minor : minor;
}

export function fromMinor(minor: number): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export type QuoteLine = {
  quantity: number;
  unitPrice: string;
};

export type QuoteTotals = {
  subtotal: string;
  tax: string;
  total: string;
};

export function quoteTotals(lines: QuoteLine[], taxRatePercent: string | number): QuoteTotals {
  if (!lines.length) throw new Error("A quotation needs at least one line.");
  const subtotal = lines.reduce((sum, line) => {
    if (!Number.isInteger(line.quantity) || line.quantity < 1) {
      throw new Error("Quantity must be a whole number of at least 1.");
    }
    return sum + toMinor(line.unitPrice) * line.quantity;
  }, 0);
  const rate = Number(taxRatePercent);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
    throw new Error("Tax rate must be between 0 and 100.");
  }
  const tax = Math.round((subtotal * rate) / 100);
  return {
    subtotal: fromMinor(subtotal),
    tax: fromMinor(tax),
    total: fromMinor(subtotal + tax),
  };
}

export function proratedCreditMinor(priceMinor: number, periodStart: Date, periodEnd: Date, at: Date): number {
  const total = periodEnd.getTime() - periodStart.getTime();
  if (total <= 0 || priceMinor <= 0) return 0;
  const left = Math.max(0, Math.min(total, periodEnd.getTime() - at.getTime()));
  return Math.round((priceMinor * left) / total);
}

export function formatMoney(amount: string | number, currency: string, locale = "en-IN"): string {
  const value = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(value)) return `${amount} ${currency}`;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}
