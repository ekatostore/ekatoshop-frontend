"use client";

import { WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

/**
 * Offline reading: "You're offline: showing what you saw at 10:42" on a page the
 * service worker saved (it stamps <meta name="eka-offline-saved">), or a plain
 * notice when the connection drops. Back online: a saved page refreshes itself.
 * Also: while offline, anything marked data-needs-network (Join, Pay, Save,
 * Send...) is dimmed (CSS) and a tap says "Needs a connection" instead of failing.
 */
export function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    const saved = document.querySelector('meta[name="eka-offline-saved"]')?.getAttribute("content") || null;
    setSavedAt(saved);
    // A saved copy counts as offline even if the phone thinks it's online (weak signal).
    const apply = () => {
      const off = !navigator.onLine || Boolean(saved);
      setOffline(off);
      document.documentElement.setAttribute("data-offline", off ? "1" : "0");
    };
    const goOnline = () => {
      if (saved) window.location.reload();          // swap the saved copy for the live page
      else apply();
    };
    apply();
    window.addEventListener("offline", apply);
    window.addEventListener("online", goOnline);

    const block = (e: Event) => {
      if (document.documentElement.getAttribute("data-offline") !== "1") return;
      const el = (e.target as Element | null)?.closest?.("[data-needs-network]");
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      toast.message("Needs a connection - try again when you’re back online.");
    };
    document.addEventListener("click", block, true);
    return () => {
      window.removeEventListener("offline", apply);
      window.removeEventListener("online", goOnline);
      document.removeEventListener("click", block, true);
    };
  }, []);

  if (!offline) return null;
  const time = savedAt ? new Date(savedAt) : null;
  const when = time && !Number.isNaN(time.getTime())
    ? time.toLocaleString("en-GB", time.toDateString() === new Date().toDateString() ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : null;
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-ink px-4 py-2 text-center text-caption text-surface">
      <WifiOff className="size-3.5 shrink-0" aria-hidden />
      <span>{when ? `You’re offline: showing what you saw at ${when}. Prices may have changed.` : "You’re offline. Some things may be out of date."}</span>
    </div>
  );
}
