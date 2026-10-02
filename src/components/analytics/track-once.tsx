"use client";

import { useEffect } from "react";

import { type AnalyticsData, trackOnce } from "@/lib/analytics";

/**
 * Records an analytics event once per browser session for `id` (e.g. one
 * "Order paid" per order). Waits for the tracker to load (slow connections) for
 * up to ~10 s; if it never does (blocked or switched off), nothing is sent.
 */
export function TrackOnce({ id, name, data }: { id: string; name: string; data?: AnalyticsData }) {
  useEffect(() => {
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (window.umami) {
        window.clearInterval(timer);
        trackOnce(id, name, data);
      } else if (tries >= 20) {
        window.clearInterval(timer);
      }
    }, 500);
    return () => window.clearInterval(timer);
    // `data` is rendered once by the server; re-sending on identity changes isn't wanted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, name]);
  return null;
}
