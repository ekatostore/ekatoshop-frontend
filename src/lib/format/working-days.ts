import { addDays, isWeekend, startOfDay } from "date-fns";

/**
 * Working days (Mon–Fri) strictly after `from`, up to and including `to`.
 * Closed Tue 8 Sep → Mon 14 Sep is 4 (Wed, Thu, Fri, Mon). Public holidays
 * aren't known to the frontend; the backend's SLA timestamps stay the
 * authority for escalation.
 */
export function workingDaysBetween(from: Date, to: Date): number {
  let day = startOfDay(addDays(from, 1));
  const end = startOfDay(to);
  let count = 0;
  while (day.getTime() <= end.getTime()) {
    if (!isWeekend(day)) count += 1;
    day = addDays(day, 1);
    if (count > 400) break;
  }
  return count;
}

/** "Day 4 of 5" - the policy day a refund obligation is on, never below 1. */
export function policyDay(since: Date, now: Date = new Date()): number {
  return Math.max(1, workingDaysBetween(since, now));
}

/** Calendar days since `date`, for "4d" age columns. */
export function ageInDays(date: Date, now: Date = new Date()): number {
  return Math.max(0, Math.floor((startOfDay(now).getTime() - startOfDay(date).getTime()) / 86_400_000));
}
