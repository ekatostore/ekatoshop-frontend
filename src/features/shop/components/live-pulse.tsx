"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { pollEvery } from "@/lib/lite/lite";
import { useLite } from "@/lib/lite/lite-provider";

interface Pulse {
  committed_units: number;
  joins_last_hour: number;
  last_join_at: string | null;
}

function ago(iso: string): string {
  const mins = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

/**
 * Live group-buy activity: "5 people joined in the last hour" (or "Last joined
 * 12 min ago"). Checks every 30 s while the page is on screen (90 s in lite
 * mode); when someone joins, the page's progress and tiers refresh.
 */
export function LivePulse({ campaignId, units }: { campaignId: string; units: number }) {
  const router = useRouter();
  const { lite } = useLite();
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [fresh, setFresh] = useState(0);
  const seen = useRef(units);

  useEffect(() => {
    let stopped = false;
    let timer = 0;
    const tick = async () => {
      if (document.visibilityState === "visible") {
        try {
          const r = await fetch(`/api/v1/shop/campaigns/${encodeURIComponent(campaignId)}/pulse/`, {
            headers: { Accept: "application/json", "x-passive-request": "1" },
          });
          if (r.ok && !stopped) {
            const p = (await r.json()) as Pulse;
            setPulse(p);
            if (p.committed_units > seen.current) {
              setFresh(p.committed_units - seen.current);
              seen.current = p.committed_units;
              router.refresh();                       // progress, tiers, buyers
            }
          }
        } catch {
          /* offline - next tick */
        }
      }
      if (!stopped) timer = window.setTimeout(tick, pollEvery(30_000, lite));
    };
    void tick();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [campaignId, lite, router]);

  if (!pulse || (!pulse.joins_last_hour && !pulse.last_join_at)) return null;
  return (
    <p className="flex items-center gap-2 text-body text-ink" aria-live="polite">
      <span className="relative flex size-2.5 shrink-0" aria-hidden>
        <span className="absolute inset-0 animate-ping rounded-full bg-[#22c55e] opacity-60 motion-reduce:animate-none" />
        <span className="relative size-2.5 rounded-full bg-[#22c55e]" />
      </span>
      {pulse.joins_last_hour > 0 ? (
        <span>
          <span className="font-semibold">{pulse.joins_last_hour} {pulse.joins_last_hour === 1 ? "person" : "people"}</span> joined in the last hour
        </span>
      ) : (
        <span className="text-secondary-text">Last joined {ago(pulse.last_join_at as string)}</span>
      )}
      {fresh > 0 ? <span className="rounded-full bg-[#22c55e]/15 px-2 py-0.5 font-semibold text-caption text-signal-good">+{fresh} just now</span> : null}
    </p>
  );
}
