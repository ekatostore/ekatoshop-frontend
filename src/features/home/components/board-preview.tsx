"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { cn } from "@/lib/cn";

import { closesLabel, filterRows, rowStatus, STATUS_LABEL, TABS, type BoardRow, type BoardStatus, type BoardTab } from "../board";
import type { HomeContent } from "../content";
import { cedis, ladderAt, tierRange } from "../ladder";
import { Glyph } from "./glyphs";
import { Bar, Dot, Kbd, type DotTone } from "./ui";

const TONE: Record<BoardStatus, DotTone> = { met: "good", near: "warn", filling: "accent" };
const COLS = "md:grid-cols-[minmax(0,1.8fr)_0.9fr_1.2fr_0.5fr_0.95fr]";

/**
 * The hero visual: a working slice of the live feed (example data, labelled).
 * No rules inside: panes are fills, rows are rounded items that lift to white
 * when selected, the tabs are a segmented control.
 */
export function BoardPreview({ url, rows, footnote }: HomeContent["board"]) {
  const [tab, setTab] = useState<BoardTab>("all");
  const [selected, setSelected] = useState(rows[0]?.id ?? "");
  const shown = filterRows(rows, tab);
  const active = shown.find((r) => r.id === selected) ?? shown[0] ?? rows[0];
  if (!active) return null;
  const count = (t: BoardTab) => filterRows(rows, t).length;

  return (
    <div className="rounded-[1.25rem] bg-home-surface p-2 text-left shadow-home-lg sm:p-3">
      <div className="flex flex-wrap items-center gap-2.5 px-1 pt-1 pb-3 sm:px-2">
        <span className="inline-flex items-center gap-2 rounded-full bg-home-raised px-3 py-1.5 font-mono text-home-subtle text-mkt-meta">
          <Dot tone="good" />
          {url}
        </span>
        <span className="rounded-full bg-home-raised px-2.5 py-1.5 font-mono text-home-faint text-mkt-meta">{footnote[0]}</span>
        <div role="tablist" aria-label="Filter the example group buys" className="order-last flex w-full gap-0.5 rounded-lg bg-home-raised p-0.5 sm:order-none sm:ml-auto sm:w-auto">
          {TABS.map((t) => {
            const on = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(t.key)}
                className={cn(
                  "inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md px-3 font-medium text-[12.5px] transition-all duration-150 sm:flex-none",
                  on ? "bg-home-surface text-home-fg shadow-[0_1px_3px_rgb(15_23_42/0.1)]" : "text-home-subtle hover:text-home-fg",
                )}
              >
                {t.label}
                <span className={cn("font-mono text-mkt-meta tabular-nums", on ? "text-home-subtle" : "text-home-faint")}>{count(t.key)}</span>
              </button>
            );
          })}
        </div>
        <span aria-hidden className="hidden h-9 items-center gap-2 rounded-lg bg-home-raised px-3 text-[12.5px] text-home-faint lg:inline-flex">
          <Search className="size-3.5" />
          Search <Kbd>/</Kbd>
        </span>
      </div>

      <div className="grid gap-2 sm:gap-3 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 rounded-xl bg-home-raised p-1.5">
          <div aria-hidden className={cn("hidden gap-4 px-3 pt-2 pb-2.5 font-mono text-home-faint text-mkt-meta uppercase tracking-[0.1em] md:grid", COLS)}>
            <span>Product</span>
            <span>Price</span>
            <span>Progress</span>
            <span>Closes</span>
            <span>Status</span>
          </div>
          <ul role="tabpanel" aria-label="Example group buys" className="flex flex-col gap-1">
            {shown.map((r) => (
              <Row key={r.id} row={r} on={r.id === active.id} onSelect={() => setSelected(r.id)} />
            ))}
          </ul>
        </div>
        {/* The detail pane is desktop-only; on phones the list and one clear action keep the hero short. */}
        <div className="hidden lg:block">
          <Detail row={active} note={footnote[1]} />
        </div>
        <Link href="/live" className="flex h-11 items-center justify-center rounded-xl bg-home-fg font-medium text-[14px] text-home-bg lg:hidden">
          See live group buys
        </Link>
      </div>
    </div>
  );
}

function Row({ row, on, onSelect }: { row: BoardRow; on: boolean; onSelect: () => void }) {
  const st = rowStatus(row);
  const s = ladderAt(row.tiers, row.committed, { target: row.target, shopPrice: row.shopPrice });
  const soon = row.closesInHours < 24;
  return (
    <li>
      <button
        type="button"
        aria-pressed={on}
        onClick={onSelect}
        className={cn(
          "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 rounded-lg px-3 py-2.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-home-accent",
          COLS,
          on ? "bg-home-surface shadow-[0_1px_3px_rgb(15_23_42/0.08),0_4px_12px_-6px_rgb(15_23_42/0.12)]" : "hover:bg-home-surface/60",
        )}
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg transition-colors", on ? "bg-home-accent-soft text-home-accent" : "bg-home-surface text-home-muted")}>
            <Glyph name={row.glyph} className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-medium text-[13.5px] text-home-fg">{row.name}</span>
            <span className="block truncate font-mono text-home-subtle text-mkt-meta">{row.spec}</span>
          </span>
        </span>
        <span className="text-right md:text-left">
          <span className="block font-mono text-[13px] text-home-fg tabular-nums">{cedis(s.price)}</span>
          <span className="block font-mono text-home-faint text-mkt-meta tabular-nums line-through">{cedis(row.shopPrice)}</span>
        </span>
        <span className="col-span-2 flex items-center gap-3 md:col-span-1">
          <Bar value={row.committed / row.target} tone={st === "met" ? "good" : "accent"} className="flex-1" />
          <span className="w-14 shrink-0 text-right font-mono text-home-subtle text-mkt-meta tabular-nums">
            {row.committed}/{row.target}
          </span>
        </span>
        <span className={cn("hidden font-mono text-[12px] tabular-nums md:block", soon ? "text-home-warn" : "text-home-subtle")}>{closesLabel(row.closesInHours)}</span>
        <span className="hidden items-center gap-2 text-[12.5px] text-home-muted md:flex">
          <Dot tone={TONE[st]} live={on && st !== "met"} />
          {STATUS_LABEL[st]}
        </span>
      </button>
    </li>
  );
}

function Detail({ row, note }: { row: BoardRow; note: string }) {
  const st = rowStatus(row);
  const s = ladderAt(row.tiers, row.committed, { target: row.target, shopPrice: row.shopPrice });
  return (
    <aside aria-label={`${row.name}, details`} className="flex h-full flex-col rounded-xl bg-home-raised p-4">
      <div className="grid h-32 place-items-center rounded-lg bg-home-surface text-home-subtle">
        <Glyph key={row.id} name={row.glyph} className="eka-fade size-16" />
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 px-1">
        <span className="font-mono text-home-subtle text-mkt-meta">
          #{row.id} · {row.category}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-home-surface px-2 py-0.5 text-[11.5px] text-home-muted">
          <Dot tone={TONE[st]} />
          {STATUS_LABEL[st]}
        </span>
      </div>
      <p className="mt-2 px-1 font-medium text-[15px] text-home-fg tracking-[-0.01em]">{row.name}</p>

      <div className="mt-3 flex items-baseline gap-2 overflow-hidden px-1">
        <span key={`${row.id}-${s.price}`} className="eka-tick font-mono text-home-fg text-mkt-price tabular-nums">
          {cedis(s.price)}
        </span>
        <span className="text-[12px] text-home-good">{cedis(s.saving)} less than in shops</span>
      </div>

      <ol aria-label="Price tiers" className="mt-4 flex flex-col gap-1">
        {row.tiers.map((t, i) => {
          const now = i === s.index;
          return (
            <li key={t.from} aria-current={now ? "step" : undefined} className={cn("flex items-center justify-between rounded-md px-3 py-2 text-[12.5px] transition-colors", now ? "bg-home-accent-soft text-home-accent" : "bg-home-surface text-home-subtle")}>
              <span>{tierRange(row.tiers, i)} people</span>
              <span className={cn("font-mono tabular-nums", now ? "font-medium" : i < s.index ? "text-home-faint line-through" : "")}>{cedis(t.price)}</span>
            </li>
          );
        })}
      </ol>

      <div className="mt-4 px-1">
        <div className="flex justify-between gap-3 font-mono text-home-subtle text-mkt-meta">
          <span>
            {row.committed} of {row.target} joined
          </span>
          <span>closes in {closesLabel(row.closesInHours)}</span>
        </div>
        <Bar value={row.committed / row.target} tone={st === "met" ? "good" : "accent"} className="mt-2" />
      </div>

      <Link href="/live" className="mt-4 flex h-10 w-full items-center justify-center rounded-lg bg-home-fg font-medium text-[13px] text-home-bg transition-colors hover:bg-home-fg/85 focus-visible:outline-2 focus-visible:outline-home-accent focus-visible:outline-offset-2">
        See live group buys
      </Link>
      <p className="mt-2 text-center font-mono text-home-faint text-mkt-meta">{note}</p>
    </aside>
  );
}
