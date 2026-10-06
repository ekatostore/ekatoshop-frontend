"use client";

import { useEffect } from "react";

/**
 * Tells the service worker who's signed in ("" = nobody). When that changes -
 * sign-out, or someone else signs in on a shared phone - it deletes every saved
 * private page (orders, account...). Runs on every shop page, so it can't be
 * skipped by signing out some other way.
 */
export function SessionSync({ userId }: { userId: string | null }) {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.ready
      .then((reg) => reg.active?.postMessage({ type: "session", user: userId ?? "" }))
      .catch(() => undefined);
  }, [userId]);
  return null;
}
