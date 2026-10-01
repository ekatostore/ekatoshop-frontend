"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";

function split(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86_400);
  const h = Math.floor((total % 86_400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return { d, clock: `${pad(h)}:${pad(m)}:${pad(s)}`, done: total === 0 };
}

/**
 * Ticking HH:MM:SS to the deadline (with a "2d" prefix past a day). Counts
 * against wall-clock time so a sleeping tab resumes correctly. The server
 * renders the initial value from the same `now` to avoid a hydration jump.
 */
export function LiveCountdown({ deadline, serverNow, className }: { deadline: string; serverNow: string; className?: string }) {
  const target = new Date(deadline).getTime();
  const [now, setNow] = useState(() => new Date(serverNow).getTime());

  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const { d, clock, done } = split(target - now);
  return (
    <time dateTime={deadline} className={cn("font-mono tabular-nums", className)} aria-live="off">
      {done ? "Closed" : d > 0 ? `${d}d ${clock}` : clock}
    </time>
  );
}
