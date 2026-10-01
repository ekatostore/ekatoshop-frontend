import { differenceInCalendarDays, differenceInSeconds, format, parseISO } from "date-fns";

/** `"2026-12-31T23:59:00Z"` → `"31 Dec 2026"`. */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "-";
  const date = typeof value === "string" ? parseISO(value) : value;
  return Number.isNaN(date.getTime()) ? "-" : format(date, "d MMM yyyy");
}

/** `"…T09:12:00Z"` → `"15 Sep 09:12"` - the audit/session timestamp style. */
export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "-";
  const date = typeof value === "string" ? parseISO(value) : value;
  return Number.isNaN(date.getTime()) ? "-" : format(date, "d MMM HH:mm");
}

/** `"10:13"` - for "Try again at 10:13". */
export function formatClock(value: string | Date | null | undefined): string {
  if (!value) return "-";
  const date = typeof value === "string" ? parseISO(value) : value;
  return Number.isNaN(date.getTime()) ? "-" : format(date, "HH:mm");
}

/**
 * Campaign countdown, as the cards show it: `"14h"`, `"4d"`, `"Closed"`.
 * Pass `now` from the caller so a server render and its hydration agree.
 */
export function timeRemaining(
  deadline: string | Date,
  now: Date = new Date(),
): { label: string; isClosed: boolean; secondsLeft: number } {
  const date = typeof deadline === "string" ? parseISO(deadline) : deadline;
  const secondsLeft = differenceInSeconds(date, now);

  if (Number.isNaN(secondsLeft) || secondsLeft <= 0) {
    return { label: "Closed", isClosed: true, secondsLeft: 0 };
  }

  const days = differenceInCalendarDays(date, now);
  if (days >= 1) return { label: `${days}d`, isClosed: false, secondsLeft };

  const hours = Math.floor(secondsLeft / 3600);
  if (hours >= 1) return { label: `${hours}h`, isClosed: false, secondsLeft };

  return { label: `${Math.max(1, Math.floor(secondsLeft / 60))}m`, isClosed: false, secondsLeft };
}

/** `84` → `"1:24"` - resend timers. */
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

/** `"…T09:12:00Z"` → `"15 Sep"` - dense table dates within the current year. */
export function formatShortDate(value: string | Date | null | undefined): string {
  if (!value) return "-";
  const date = typeof value === "string" ? parseISO(value) : value;
  return Number.isNaN(date.getTime()) ? "-" : format(date, "d MMM");
}
