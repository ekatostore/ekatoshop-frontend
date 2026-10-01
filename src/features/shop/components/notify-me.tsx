"use client";

import { Bell, Check } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";

import { subscribeRestock } from "../actions";

/** For a closed campaign: "Notify me when it reopens" (restock alert by SMS). */
export function NotifyMe({ campaignId, signedIn, reason, interest }: { campaignId: string; signedIn: boolean; reason?: string | null; interest?: number | null }) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <section id="notify" className="flex flex-col gap-2 rounded-card border border-border-card bg-surface p-5">
      <p className="font-bold text-body-lg text-ink">This group closed before reaching its target</p>
      <p className="text-body text-secondary-text">
        {reason ? `${reason} ` : ""}We’re gauging demand for a relaunch{interest ? ` - ${interest} ${interest === 1 ? "person wants" : "people want"} this back` : ""}. Get a text the moment it reopens.
      </p>
      {done ? (
        <p className="eka-pop mt-1 flex items-center gap-2 font-semibold text-body text-signal-good"><Check className="size-4" aria-hidden /> We’ll text you when it reopens.</p>
      ) : signedIn ? (
        <button type="button" disabled={pending} onClick={() => start(async () => { const r = await subscribeRestock(campaignId); if (r.ok) setDone(true); else setError(r.error.detail); })} className="mt-1 inline-flex h-11 w-fit items-center gap-2 rounded-btn border border-border px-4 font-semibold text-body text-ink hover:bg-background-modal disabled:opacity-60">
          <Bell className="size-4" aria-hidden /> Notify me
        </button>
      ) : (
        <Link href={`/login?next=${encodeURIComponent(`/campaigns/${campaignId}#notify`)}`} className="mt-1 inline-flex h-11 w-fit items-center rounded-btn border border-border px-4 font-semibold text-body text-ink">Sign in to get notified</Link>
      )}
      {error ? <p role="alert" className="text-body text-danger">{error}</p> : null}
    </section>
  );
}
