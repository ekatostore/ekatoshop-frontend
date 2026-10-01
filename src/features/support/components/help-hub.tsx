"use client";

import { ArrowRight, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";

import { ALL_HELP, HELP_SECTIONS, type HelpItem } from "../help-content";
import { searchHelp } from "../support-view";

function Row({ item, i }: { item: HelpItem; i: number }) {
  return (
    <li className="eka-rise border-border-hairline border-t first:border-t-0" style={{ "--i": i } as CSSProperties}>
      <Link href={item.href} className="group -mx-2 flex items-center justify-between gap-4 rounded-box px-2 py-3.5 transition-colors hover:bg-background-modal">
        <span className="text-body-lg text-ink">{item.title}</span>
        <ArrowRight className="size-4 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
      </Link>
    </li>
  );
}

/** Search + the two sections (design: Help & support). Results replace the sections while typing. */
export function HelpHub() {
  const [q, setQ] = useState("");
  const results = useMemo(() => searchHelp(ALL_HELP, q), [q]);
  const searching = q.trim().length > 1;

  return (
    <div className="flex flex-col gap-3">
      <label className="flex h-12 items-center gap-2.5 rounded-card border border-border-card bg-surface px-4 transition-shadow focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15">
        <Search className="size-4 shrink-0 text-muted" aria-hidden />
        <span className="sr-only">Search help</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search help" className="min-w-0 flex-1 bg-transparent text-input-mobile text-ink outline-none placeholder:text-muted lg:text-body-lg" />
        {q ? (
          <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="grid size-7 place-items-center rounded-full text-muted hover:bg-background-modal hover:text-ink">
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </label>

      {searching ? (
        <section aria-live="polite" className="eka-fade rounded-card border border-border-card bg-surface px-4 py-2 sm:px-5">
          {results.length ? (
            <>
              <h2 className="pt-3 pb-1 font-bold text-title text-ink">
                {results.length} {results.length === 1 ? "answer" : "answers"}
              </h2>
              <ul>
                {results.map((it, i) => (
                  <Row key={it.id} item={it} i={i} />
                ))}
              </ul>
            </>
          ) : (
            <div className="py-6 text-center">
              <p className="font-bold text-title text-ink">No answers for “{q.trim()}”</p>
              <p className="mt-1 text-body text-secondary-text">Try another word, or ask us directly.</p>
              <Link href="/support/new" className="mt-4 inline-flex h-10 items-center rounded-btn bg-primary px-4 font-bold text-body text-primary-foreground">
                Message us
              </Link>
            </div>
          )}
        </section>
      ) : (
        HELP_SECTIONS.map((s) => (
          <section key={s.title} aria-label={s.title} className="rounded-card border border-border-card bg-surface px-4 pt-4 pb-1.5 sm:px-5">
            <h2 className="font-bold text-title text-ink">{s.title}</h2>
            <ul className="mt-1">
              {s.items.map((it, i) => (
                <Row key={it.id} item={it} i={i} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
