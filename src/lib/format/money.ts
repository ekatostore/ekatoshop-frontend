/**
 * Money arrives from Django as decimal *strings* (NUMERIC(14,2)). Keep it that
 * way: parse only to display. Never add or multiply money in JS floats - if an
 * amount needs arithmetic, the backend should send the computed value.
 */

const GHS_GROUPING = new Intl.NumberFormat("en-GH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const GHS_WHOLE = new Intl.NumberFormat("en-GH", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

function toNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** `"4250.00"` → `"₵4,250.00"`. Pass `{ decimals: false }` for `"₵4,250"`. */
export function formatGhs(
  value: string | number | null | undefined,
  { decimals = true }: { decimals?: boolean } = {},
): string {
  const amount = toNumber(value);
  if (amount === null) return "-";
  return `₵${(decimals ? GHS_GROUPING : GHS_WHOLE).format(amount)}`;
}

/** `1300000` → `"₵1.3m"`. For headline stats only, never for an amount owed. */
export function formatGhsCompact(value: string | number | null | undefined): string {
  const amount = toNumber(value);
  if (amount === null) return "-";
  if (Math.abs(amount) >= 1_000_000) return `₵${(amount / 1_000_000).toFixed(1)}m`;
  if (Math.abs(amount) >= 1_000) return `₵${(amount / 1_000).toFixed(1)}k`;
  return formatGhs(amount, { decimals: false });
}

/** `0.78` → `"78%"`; campaign progress arrives as a 0–1 double. */
export function formatProgress(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "-";
  return `${Math.round(value * 100)}%`;
}

/* ───────── Exact display arithmetic ─────────
 * Where the backend doesn't send an aggregate yet (per-campaign held funds,
 * tier revenue), we sum in integer pesewas - never floats - and format once.
 */

/** `"4250.50"` → `425050`. Invalid / empty → 0. */
export function toPesewas(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const text = typeof value === "number" ? value.toFixed(2) : value.trim();
  const match = /^(-)?(\d*)(?:\.(\d{0,2}))?/.exec(text);
  if (!match) return 0;
  const [, sign, whole = "0", frac = ""] = match;
  const pesewas = Number.parseInt(whole || "0", 10) * 100 + Number.parseInt(frac.padEnd(2, "0") || "0", 10);
  return sign ? -pesewas : pesewas;
}

/** `42505000` → `"425,050"` (whole cedis, no symbol) - the dense table style. */
export function formatPesewasWhole(pesewas: number): string {
  return GHS_WHOLE.format(Math.round(pesewas / 100));
}

/** `"862400.00"` → `"862k"`, `"1300000"` → `"1.3m"` - metric cards pair this with a separate ₵. */
export function formatCompactAmount(value: string | number | null | undefined): string {
  const amount = toNumber(value);
  if (amount === null) return "-";
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return `${(amount / 1_000_000).toFixed(1).replace(/\.0$/, "")}m`;
  if (abs >= 1_000) return `${Math.round(amount / 1_000)}k`;
  return GHS_WHOLE.format(amount);
}

/** `"4250.00"` → `"4,250"`. */
export function formatWhole(value: string | number | null | undefined): string {
  const amount = toNumber(value);
  return amount === null ? "-" : GHS_WHOLE.format(amount);
}
