import { differenceInCalendarDays, differenceInMinutes, format, isSameYear, parseISO } from "date-fns";

import { targetHref } from "@/features/ops/targets";

import type { AlertTone, StaffAlert } from "./types";

/**
 * Pure helpers for the bell and the notifications page. `now` is always a
 * parameter so tests are deterministic and a re-render tick is explicit.
 */

/** "just now" · "18m ago" · "2h ago" · "yesterday" · "15 Sep" · "15 Sep 2025". */
export function relativeTime(iso: string, now: Date): string {
  const date = parseISO(iso);
  if (Number.isNaN(date.getTime())) return "";
  const minutes = differenceInMinutes(now, date);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ago`;
  if (differenceInCalendarDays(now, date) === 1) return "yesterday";
  return isSameYear(now, date) ? format(date, "d MMM") : format(date, "d MMM yyyy");
}

/** Group header on the full page: "Today", "Yesterday", "Monday 14 Sep". */
export function dayLabel(iso: string, now: Date): string {
  const date = parseISO(iso);
  if (Number.isNaN(date.getTime())) return "Earlier";
  const days = differenceInCalendarDays(now, date);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return isSameYear(now, date) ? format(date, "EEEE d MMM") : format(date, "d MMM yyyy");
}

/** Consecutive alerts sharing a day label, in feed order. */
export function groupByDay(alerts: StaffAlert[], now: Date): Array<{ label: string; items: StaffAlert[] }> {
  const groups: Array<{ label: string; items: StaffAlert[] }> = [];
  for (const alert of alerts) {
    const label = dayLabel(alert.created_at, now);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(alert);
    else groups.push({ label, items: [alert] });
  }
  return groups;
}

/** Dot colour per tone - the design's green / red / amber / blue. */
export const TONE_DOT: Record<AlertTone, string> = {
  good: "bg-signal-good",
  bad: "bg-signal-bad",
  warn: "bg-signal-warn",
  info: "bg-accent",
  neutral: "bg-muted",
};

/** Screen-reader word for the dot, so colour isn't the only signal. */
export const TONE_LABEL: Record<AlertTone, string> = {
  good: "Good news",
  bad: "Problem",
  warn: "Needs attention",
  info: "Heads up",
  neutral: "Update",
};

export function toneOf(alert: Pick<StaffAlert, "tone">): AlertTone {
  return alert.tone in TONE_DOT ? alert.tone : "neutral";
}

export function alertHref(alert: Pick<StaffAlert, "target_type" | "target_id" | "target_ref">): string | null {
  return targetHref(alert.target_type, alert.target_id, alert.target_ref);
}

/** The `cursor` param out of DRF's absolute `next` URL (which points at Django, not the BFF). */
export function cursorFrom(next: string | null | undefined): string | undefined {
  if (!next) return undefined;
  try {
    return new URL(next, "http://placeholder.invalid").searchParams.get("cursor") ?? undefined;
  } catch {
    return undefined;
  }
}

/** Newest `created_at` among alerts, for read-all's `before` cut-off. */
export function newestCreatedAt(alerts: Pick<StaffAlert, "created_at">[]): string | null {
  let best: string | null = null;
  let bestMs = -Infinity;
  for (const a of alerts) {
    const ms = Date.parse(a.created_at);
    if (Number.isFinite(ms) && ms > bestMs) {
      bestMs = ms;
      best = a.created_at;
    }
  }
  return best;
}

/** "3 unread" for the bell's accessible name. */
export function bellLabel(unread: number): string {
  if (unread <= 0) return "Notifications";
  return `Notifications, ${unread > 99 ? "99+" : unread} unread`;
}
