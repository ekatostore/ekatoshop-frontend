"use client";

import { Star } from "lucide-react";
import { useId } from "react";

import { cn } from "@/lib/cn";

const GOLD = "#f2b233";

/** Read-only stars (rounded to the nearest half for the fill). */
export function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} role="img" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, rating - (i - 1)));
        return (
          <span key={i} className="relative inline-block size-[1em]" aria-hidden>
            <Star className="absolute inset-0 size-full text-border-card" strokeWidth={1.5} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${Math.round(fill * 2) * 50}%` }}>
              <Star className="size-[1em]" fill={GOLD} stroke={GOLD} strokeWidth={1.5} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/** Pick 1-5 stars: a real radio group, so it works with keyboard and screen readers. */
export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 font-semibold text-body text-ink">Your rating</legend>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <label key={i} className="cursor-pointer rounded-md p-0.5 focus-within:ring-2 focus-within:ring-accent">
            <input type="radio" name={name} value={i} checked={value === i} onChange={() => onChange(i)} className="sr-only" aria-label={`${i} star${i === 1 ? "" : "s"} - ${WORDS[i]}`} />
            <Star className="size-8 transition-transform active:scale-90" fill={i <= value ? GOLD : "none"} stroke={i <= value ? GOLD : "currentColor"} strokeWidth={1.5} aria-hidden />
          </label>
        ))}
        <span className="ml-2 text-body text-secondary-text">{WORDS[value] ?? ""}</span>
      </div>
    </fieldset>
  );
}
