"use client";

import { useId, useState, type CSSProperties } from "react";

import { cn } from "@/lib/cn";

import type { HomeContent } from "../content";
import { cedis, ladderAt, tierRange } from "../ladder";
import { Dot } from "./ui";

/** The price ladder, hands-on: drag the group size and watch the tier and the target respond. */
export function LadderTile({ product, shopPrice, target, tiers, max, start }: HomeContent["bento"]["ladder"]) {
  const id = useId();
  const [people, setPeople] = useState(start);
  const s = ladderAt(tiers, people, { target, shopPrice });
  return (
    <div className="flex h-full flex-col">
      <p className="font-mono text-home-subtle text-mkt-meta">
        example · {product} · shop price {cedis(shopPrice)}
      </p>
      <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 overflow-hidden">
        <span key={s.price} className="eka-tick font-mono text-[2.5rem] text-home-fg leading-none tracking-[-0.04em] tabular-nums">
          {cedis(s.price)}
        </span>
        <span className="text-[13px] text-home-good">{cedis(s.saving)} below the shop price</span>
      </div>

      <ol aria-label="Price tiers" className="mt-6 grid grid-cols-3 gap-1.5">
        {tiers.map((t, i) => {
          const now = i === s.index;
          return (
            <li key={t.from} aria-current={now ? "step" : undefined} className={cn("rounded-xl px-3 py-3 transition-colors duration-200", now ? "bg-home-accent-soft" : "bg-home-raised")}>
              <span className="block font-mono text-home-subtle text-mkt-meta">{tierRange(tiers, i)} people</span>
              <span className={cn("mt-1 block font-mono text-[15px] tabular-nums", now ? "font-medium text-home-accent" : i < s.index ? "text-home-faint line-through" : "text-home-muted")}>{cedis(t.price)}</span>
            </li>
          );
        })}
      </ol>

      <div className="mt-auto pt-8">
        <div className="flex items-baseline justify-between">
          <label htmlFor={id} className="text-[13px] text-home-muted">
            People in the group
          </label>
          <output htmlFor={id} className="font-mono text-[13px] text-home-fg tabular-nums">
            {people}
          </output>
        </div>
        <input
          id={id}
          type="range"
          min={0}
          max={max}
          value={people}
          onChange={(e) => setPeople(Number(e.target.value))}
          aria-valuetext={`${people} people, ${cedis(s.price)} each`}
          className="eka-range mt-1"
          style={{ "--fill": `${(people / max) * 100}%` } as CSSProperties}
        />
        <p className="mt-2 flex items-center gap-2 text-[13px] text-home-muted">
          <Dot tone={s.toTarget ? "accent" : "good"} />
          {s.toTarget ? `${s.toTarget} more to reach the target of ${target}. Money stays held until then.` : `Target of ${target} met. The factory order goes out.`}
          {s.next ? <span className="ml-auto hidden font-mono text-home-subtle text-mkt-meta sm:inline">next tier in {s.next.needed}</span> : null}
        </p>
      </div>
    </div>
  );
}
