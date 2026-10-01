"use client";

import { useEffect } from "react";

import { Callout } from "@/components/ui";
import { useCountdown } from "@/hooks/use-countdown";
import { formatCountdown } from "@/lib/format/date";

import type { ActionError } from "../types";

/**
 * Form-level error banner. Per-field validation is shown under each field, so
 * this stays quiet for pure field errors and speaks up for domain errors - 
 * wrong credentials, lockouts, cooldowns - turning `retry_after` / `locked_until`
 * into a live "Try again in 4:59" countdown.
 */

/** Waits, not mistakes - amber. Includes the backend's SMS-protection caps (otp_limit, sms_paused). */
const WARN_CODES = new Set(["rate_limited", "otp_cooldown", "code_locked", "account_locked", "otp_limit", "sms_paused"]);

function secondsUntil(iso: string | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso) - Date.now();
  return Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
}

export function AuthFormError({ error }: { error: ActionError | null }) {
  const initial = error ? (error.retryAfter ?? secondsUntil(error.lockedUntil)) : 0;
  const { secondsLeft, start } = useCountdown(initial);

  useEffect(() => {
    start(initial);
  }, [error?.code, error?.lockedUntil, error?.retryAfter, initial, start]);

  // Field-only validation: the fields show it themselves.
  if (!error || (error.code === "validation_error" && error.fieldErrors)) return null;

  const parts = [error.detail];
  if (secondsLeft > 0 && (error.retryAfter || error.lockedUntil)) {
    parts.push(`Try again in ${formatCountdown(secondsLeft)}.`);
  }
  if (typeof error.attemptsRemaining === "number") {
    const n = error.attemptsRemaining;
    parts.push(`${n} attempt${n === 1 ? "" : "s"} left.`);
  }

  return <Callout tone={WARN_CODES.has(error.code) ? "warn" : "error"}>{parts.join(" ")}</Callout>;
}
