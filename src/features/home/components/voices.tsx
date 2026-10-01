import { cn } from "@/lib/cn";

import type { HomeContent } from "../content";
import { CARD, Label, Section } from "./ui";

/** Figures on the left, quotes in an offset grid. Empty lists don't render. */
export function Voices({ voices }: { voices: HomeContent["voices"] }) {
  if (!voices.figures.length && !voices.quotes.length) return null;
  return (
    <Section labelledBy="voices-title">
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-4">
          <Label>{voices.label}</Label>
          <h2 id="voices-title" className="mt-4 text-balance text-home-fg text-mkt-h2">
            {voices.heading}
          </h2>
          {voices.figures.length ? (
            <dl className="mt-10 grid gap-2 sm:grid-cols-3 lg:grid-cols-1">
              {voices.figures.map((f) => (
                <div key={f.label} className={cn(CARD, "flex flex-col-reverse gap-1 p-4 lg:flex-row lg:items-baseline lg:justify-between lg:gap-6 lg:px-5")}>
                  <dt className="text-home-muted text-mkt-small">{f.label}</dt>
                  <dd className="font-mono text-[1.375rem] text-home-fg tracking-[-0.02em] tabular-nums">{f.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
        <ul className="grid content-start gap-4 sm:grid-cols-2 lg:col-span-8">
          {voices.quotes.map((q, i) => (
            <li key={q.name} className={cn(CARD, "flex flex-col justify-between p-6", i === 1 && "sm:mt-12")}>
              <blockquote className="text-home-fg text-mkt-body">“{q.quote}”</blockquote>
              <p className="mt-8 flex items-center gap-3">
                <span aria-hidden className="grid size-8 place-items-center rounded-full bg-home-raised font-mono text-home-muted text-mkt-meta">
                  {q.name[0]}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] text-home-fg">
                    {q.name}, {q.place}
                  </span>
                  <span className="block font-mono text-home-subtle text-mkt-meta">bought: {q.bought.toLowerCase()}</span>
                </span>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
