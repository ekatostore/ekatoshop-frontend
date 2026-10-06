"use client";

import { Gauge } from "lucide-react";

import { cn } from "@/lib/cn";

import type { LitePref } from "./lite";
import { useLite } from "./lite-provider";

const OPTIONS: { value: LitePref; label: string; hint: string }[] = [
  { value: "auto", label: "Auto", hint: "On when Data Saver is on or the connection is slow" },
  { value: "on", label: "On", hint: "Always use less data" },
  { value: "off", label: "Off", hint: "Full-quality images" },
];

/** Account: Data saver (lite mode) - Auto / On / Off. */
export function DataSaverCard() {
  const { lite, pref, setPref } = useLite();
  return (
    <section aria-labelledby="data-saver" className="rounded-card border border-border-card bg-surface p-4">
      <div className="flex items-center gap-2">
        <Gauge className="size-4 text-secondary-text" aria-hidden />
        <h2 id="data-saver" className="font-bold text-body text-ink">Data saver</h2>
        <span className={cn("ml-auto rounded-full px-2 py-0.5 font-semibold text-caption", lite ? "bg-signal-good/15 text-signal-good" : "bg-background-modal text-secondary-text")}>
          {lite ? "On now" : "Off now"}
        </span>
      </div>
      <p className="mt-1 text-body text-secondary-text">Lighter images and fewer background checks - saves mobile data.</p>
      <div role="radiogroup" aria-label="Data saver" className="mt-3 grid grid-cols-3 gap-2">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={pref === o.value}
            onClick={() => setPref(o.value)}
            className={cn(
              "rounded-btn border px-2 py-2 font-semibold text-body transition-colors",
              pref === o.value ? "border-ink bg-ink text-surface" : "border-border-card text-ink hover:bg-background-modal",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-caption text-muted">{OPTIONS.find((o) => o.value === pref)?.hint}</p>
    </section>
  );
}
