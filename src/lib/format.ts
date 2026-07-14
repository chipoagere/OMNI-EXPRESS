// ============================================================
// OMNI EXPRESS — formatting helpers
// ============================================================

const usdFmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function usd(n: number): string {
  return usdFmt.format(n);
}

export function signedUsd(n: number, type: "cash-in" | "cash-out"): string {
  const sign = type === "cash-in" ? "+" : "-";
  return `${sign}${usd(Math.abs(n))}`;
}

export function compactUsd(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return usd(n);
}

export function pct(n: number, digits = 1): string {
  return `${(n * 100).toFixed(digits)}%`;
}
