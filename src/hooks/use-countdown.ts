"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Seconds-remaining countdown for resend timers and lockouts.
 *
 * Counts against a wall-clock deadline rather than decrementing a counter, so
 * a backgrounded tab (or a phone that sleeps) resumes with the right number.
 */
export function useCountdown(initialSeconds = 0) {
  const [deadline, setDeadline] = useState<number | null>(() =>
    initialSeconds > 0 ? Date.now() + initialSeconds * 1000 : null,
  );
  const [secondsLeft, setSecondsLeft] = useState(Math.max(0, Math.ceil(initialSeconds)));

  useEffect(() => {
    if (deadline === null) return;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) setDeadline(null);
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [deadline]);

  const start = useCallback((seconds: number) => {
    if (seconds <= 0) {
      setDeadline(null);
      setSecondsLeft(0);
      return;
    }
    setDeadline(Date.now() + seconds * 1000);
    setSecondsLeft(Math.ceil(seconds));
  }, []);

  return { secondsLeft, isRunning: secondsLeft > 0, start };
}
