import type { DutyClass, Supplier } from "./types";

/** "18–24d" */
export function leadLabel(s: Pick<Supplier, "lead_time_min" | "lead_time_max">, unit = "d"): string {
  const { lead_time_min: a, lead_time_max: b } = s;
  if (a && b) return a === b ? `${a}${unit}` : `${a}–${b}${unit}`;
  if (a || b) return `${a ?? b}${unit}`;
  return "-";
}

/** On-time share as "94%" with a tone: ≥90 good, ≥80 warn, else bad. Accepts 0.94 or 94. */
export function onTime(rate: number | string | null | undefined): { label: string; tone: "good" | "warn" | "bad" | "muted" } {
  if (rate == null || rate === "") return { label: "-", tone: "muted" };
  const n = Number(rate);
  if (!Number.isFinite(n)) return { label: "-", tone: "muted" };
  const pct = n <= 1 ? n * 100 : n;
  return { label: `${Math.round(pct)}%`, tone: pct >= 90 ? "good" : pct >= 80 ? "warn" : "bad" };
}

/** Defect rate "1.2%" from 0.012 or 1.2. */
export function percentLabel(rate: number | string | null | undefined): string {
  if (rate == null || rate === "") return "-";
  const n = Number(rate);
  if (!Number.isFinite(n)) return "-";
  const pct = n <= 1 ? n * 100 : n;
  return `${pct.toFixed(1).replace(/\.0$/, "")}%`;
}

/** "Guangdong, CN" */
export function placeLabel(s: Pick<Supplier, "city" | "country">): string {
  return [s.city, s.country].filter(Boolean).join(", ") || "-";
}

/** "Ningbo, CN" → { city: "Ningbo", country: "CN" }; the last comma splits. */
export function splitPlace(value: string): { city: string; country: string } {
  const i = value.lastIndexOf(",");
  if (i < 0) return { city: value.trim(), country: "" };
  return { city: value.slice(0, i).trim(), country: value.slice(i + 1).trim() };
}

/** Duty class as "IT · 5% duty" (the design adds "duty" on the first row only; we keep it short). */
export function dutyLabel(duty: DutyClass | undefined): string {
  if (!duty) return "-";
  const n = Number(duty.duty_rate);
  const pct = Number.isFinite(n) ? `${n <= 1 ? Math.round(n * 1000) / 10 : n}%` : duty.duty_rate;
  return `${duty.name} · ${pct}`;
}

/** WhatsApp deep link from any phone format (Ghana local numbers get +233). */
export function waLink(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 10) digits = `233${digits.slice(1)}`;
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}
