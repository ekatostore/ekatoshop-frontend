"use client";

import { useEffect, useState } from "react";

/** A clock for relative times ("18m ago") that ticks while something is on screen. */
export function useNow(active: boolean, everyMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), everyMs);
    return () => window.clearInterval(id);
  }, [active, everyMs]);
  return now;
}
