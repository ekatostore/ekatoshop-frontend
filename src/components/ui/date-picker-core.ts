/**
 * Pure date logic behind <DatePicker>. Dates are plain "YYYY-MM-DD" strings - 
 * the same values a native <input type="date"> uses - so there's no timezone
 * conversion anywhere: 14 Oct is 14 Oct on every device.
 */
export interface Ymd {
  y: number;
  /** 0–11 */
  m: number;
  d: number;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function parseYmd(value: string | null | undefined): Ymd | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "");
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  if (m < 0 || m > 11 || d < 1 || d > daysInMonth(y, m)) return null;
  return { y, m, d };
}

export function formatYmd(v: Ymd): string {
  return `${v.y}-${pad(v.m + 1)}-${pad(v.d)}`;
}

/** "HH:mm" from a datetime or time value; null when absent. */
export function parseTime(value: string | null | undefined): { h: number; min: number } | null {
  const match = /(?:T|^)(\d{2}):(\d{2})/.exec(value ?? "");
  if (!match) return null;
  const h = Number(match[1]);
  const min = Number(match[2]);
  return h <= 23 && min <= 59 ? { h, min } : null;
}

export function formatTime(h: number, min: number): string {
  return `${pad(h)}:${pad(min)}`;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
}

/** Day arithmetic in UTC so daylight-saving never shifts a date. */
export function addDays(v: Ymd, days: number): Ymd {
  const t = new Date(Date.UTC(v.y, v.m, v.d + days));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate() };
}

/** Same day next/previous month, clamped (31 Jan + 1 month → 28/29 Feb). */
export function addMonths(v: Ymd, months: number): Ymd {
  const total = v.y * 12 + v.m + months;
  const y = Math.floor(total / 12);
  const m = ((total % 12) + 12) % 12;
  return { y, m, d: Math.min(v.d, daysInMonth(y, m)) };
}

export function compareYmd(a: Ymd, b: Ymd): number {
  return a.y - b.y || a.m - b.m || a.d - b.d;
}

export function sameYmd(a: Ymd | null, b: Ymd | null): boolean {
  return Boolean(a && b && compareYmd(a, b) === 0);
}

/** 0 = Monday … 6 = Sunday (weeks start on Monday). */
export function weekday(v: Ymd): number {
  return (new Date(Date.UTC(v.y, v.m, v.d)).getUTCDay() + 6) % 7;
}

/** The 6×7 grid shown for a month, Monday-first, padded with neighbouring days. */
export function monthGrid(y: number, m: number): Ymd[][] {
  const first = { y, m, d: 1 };
  let cursor = addDays(first, -weekday(first));
  const weeks: Ymd[][] = [];
  for (let w = 0; w < 6; w++) {
    const week: Ymd[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(cursor);
      cursor = addDays(cursor, 1);
    }
    weeks.push(week);
  }
  return weeks;
}

export function isOutOfRange(v: Ymd, min: Ymd | null, max: Ymd | null): boolean {
  return Boolean((min && compareYmd(v, min) < 0) || (max && compareYmd(v, max) > 0));
}

export function clampYmd(v: Ymd, min: Ymd | null, max: Ymd | null): Ymd {
  if (min && compareYmd(v, min) < 0) return min;
  if (max && compareYmd(v, max) > 0) return max;
  return v;
}

export function todayYmd(now = new Date()): Ymd {
  return { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = MONTHS.map((n) => n.slice(0, 3));
export const WEEKDAYS = [
  { short: "Mo", long: "Monday" },
  { short: "Tu", long: "Tuesday" },
  { short: "We", long: "Wednesday" },
  { short: "Th", long: "Thursday" },
  { short: "Fr", long: "Friday" },
  { short: "Sa", long: "Saturday" },
  { short: "Su", long: "Sunday" },
];

/** "14 Oct 2026". */
export function displayDate(v: Ymd): string {
  return `${v.d} ${MONTHS_SHORT[v.m]} ${v.y}`;
}

/** "Wednesday, 14 October 2026" - for screen readers. */
export function spokenDate(v: Ymd): string {
  return `${WEEKDAYS[weekday(v)]?.long}, ${v.d} ${MONTHS[v.m]} ${v.y}`;
}
