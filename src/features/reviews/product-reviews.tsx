"use client";

import { BadgeCheck, MessageSquareText } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import type { PublicReview, ReviewSummary } from "@/features/shop/types";

import { Stars } from "./stars";

const PAGE = 5;

/** Verified reviews of this product (all its group buys): summary, distribution, newest first. */
export function ProductReviews({ campaignId, summary }: { campaignId: string; summary: ReviewSummary | null }) {
  const [items, setItems] = useState<PublicReview[]>([]);
  const [next, setNext] = useState<number | null>(0);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (offset: number) => {
    setLoading(true);
    try {
      const r = await fetch(`/api/v1/shop/campaigns/${encodeURIComponent(campaignId)}/reviews/?limit=${PAGE}&offset=${offset}`, {
        headers: { Accept: "application/json", "x-passive-request": "1" },
      });
      if (r.ok) {
        const d = (await r.json()) as { results: PublicReview[]; next_offset: number | null };
        setItems((cur) => (offset === 0 ? d.results : [...cur, ...d.results]));
        setNext(d.next_offset);
      }
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    if (summary?.count) void load(0);
  }, [load, summary?.count]);

  if (!summary?.count) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-center">
        <MessageSquareText className="size-8 text-muted" aria-hidden />
        <p className="font-semibold text-body text-ink">No reviews yet</p>
        <p className="max-w-sm text-body text-secondary-text">Reviews come only from verified buyers, after their order is delivered.</p>
      </div>
    );
  }

  const max = Math.max(1, ...Object.values(summary.distribution));
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8">
        <div className="flex flex-col items-start gap-1">
          <p className="font-bold font-mono text-[2.5rem] text-ink leading-none tabular-nums">{summary.average?.toFixed(1)}</p>
          <Stars rating={summary.average ?? 0} className="text-[18px]" />
          <p className="text-caption text-secondary-text">
            {summary.count} verified review{summary.count === 1 ? "" : "s"}
          </p>
        </div>
        <ul className="flex flex-col gap-1.5" aria-label="Ratings breakdown">
          {(["5", "4", "3", "2", "1"] as const).map((k) => (
            <li key={k} className="flex items-center gap-2 text-caption">
              <span className="w-3 font-mono text-secondary-text tabular-nums">{k}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-background-modal">
                <span className="block h-full rounded-full bg-[#f2b233]" style={{ width: `${(summary.distribution[k] / max) * 100}%` }} />
              </span>
              <span className="w-6 text-right font-mono text-secondary-text tabular-nums">{summary.distribution[k]}</span>
            </li>
          ))}
        </ul>
      </div>

      <ul className="flex flex-col divide-y divide-border-hairline">
        {items.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 py-4">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Stars rating={r.rating} className="text-[15px]" />
              <span className="font-semibold text-body text-ink">{r.author}</span>
              <span className="inline-flex items-center gap-1 text-caption text-signal-good">
                <BadgeCheck className="size-3.5" aria-hidden /> Verified buyer
              </span>
              <span className="text-caption text-muted">· {new Date(r.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
            </div>
            {r.body ? <p className="whitespace-pre-line text-body text-ink">{r.body}</p> : null}
            {r.photos.length ? (
              <div className="flex flex-wrap gap-2">
                {r.photos.map((url) => (
                  <a key={url} href={url} target="_blank" rel="noreferrer" className="block size-20 overflow-hidden rounded-box border border-border-card">
                    {/* eslint-disable-next-line @next/next/no-img-element -- buyer photo on Cloudinary (already optimised) */}
                    <img src={url} alt={`Photo from ${r.author}`} loading="lazy" className="size-full object-cover" />
                  </a>
                ))}
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      {next !== null && next > 0 ? (
        <button type="button" onClick={() => void load(next)} disabled={loading} className="self-start font-semibold text-accent text-body hover:underline disabled:opacity-60">
          {loading ? "Loading…" : "Show more reviews"}
        </button>
      ) : null}
    </div>
  );
}
