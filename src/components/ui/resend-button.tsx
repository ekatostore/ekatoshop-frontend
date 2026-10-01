"use client";

import { useEffect } from "react";

import { useCountdown } from "@/hooks/use-countdown";
import { formatCountdown } from "@/lib/format/date";

export interface ResendButtonProps {
  /** Seconds from the API's `resend_available_in`; re-arms when it changes. */
  availableIn: number;
  onResend: () => void;
  pending?: boolean;
  idleLabel?: string;
}

/**
 * "Resend code in 0:38" → "Resend code". Drives every resend countdown in the
 * auth flow from the backend's own cooldown, never a client-side guess.
 */
export function ResendButton({
  availableIn,
  onResend,
  pending = false,
  idleLabel = "Resend code",
}: ResendButtonProps) {
  const { secondsLeft, isRunning, start } = useCountdown(availableIn);

  useEffect(() => {
    start(availableIn);
  }, [availableIn, start]);

  if (isRunning) {
    return (
      <p className="text-body text-secondary-text" aria-live="polite">
        {idleLabel} in <span className="font-mono">{formatCountdown(secondsLeft)}</span>
      </p>
    );
  }

  return (
    <button
      type="button"
      onClick={onResend}
      disabled={pending}
      className="font-medium text-accent text-body underline-offset-2 hover:underline disabled:opacity-50"
    >
      {idleLabel}
    </button>
  );
}
