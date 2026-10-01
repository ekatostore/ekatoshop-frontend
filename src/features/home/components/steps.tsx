import { Check, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

import type { HomeContent } from "../content";
import { Bar, CARD, Dot, Section, SectionHeader, Tag } from "./ui";

function Snippet({ children }: { children: ReactNode }) {
  return <div className="rounded-xl bg-home-raised p-3.5 text-[12px]">{children}</div>;
}

/** What each step looks like in the product. */
const SNIPPETS: ReactNode[] = [
  <Snippet key="pay">
    <div className="flex items-center justify-between text-home-muted">
      <span>MTN MoMo</span>
      <span className="font-mono text-home-subtle">••• 7788</span>
    </div>
    <div className="mt-2 flex items-center justify-between">
      <span className="font-mono text-home-fg tabular-nums">₵4,250.00</span>
      <Tag tone="accent">held</Tag>
    </div>
  </Snippet>,
  <Snippet key="fill">
    <div className="flex items-center justify-between font-mono text-home-subtle text-mkt-meta">
      <span>40 / 40 joined</span>
      <span>100%</span>
    </div>
    <Bar value={1} tone="good" className="mt-2" />
    <p className="mt-2 flex items-center gap-2 text-home-good">
      <Dot tone="good" /> Target met, order placed
    </p>
  </Snippet>,
  <Snippet key="ship">
    <div className="flex gap-1">
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className={cn("h-1 flex-1 rounded-full", i < 2 ? "bg-home-good" : i === 2 ? "bg-home-accent" : "bg-home-inset")} />
      ))}
    </div>
    <p className="mt-2 text-home-fg">Clearing customs, Tema</p>
    <p className="font-mono text-home-subtle text-mkt-meta">duty included · nothing to pay</p>
  </Snippet>,
  <Snippet key="door">
    <p className="flex items-center gap-2 text-home-fg">
      <span className="grid size-4 place-items-center rounded-full bg-home-good text-home-bg">
        <Check className="size-3" strokeWidth={3} aria-hidden />
      </span>
      Delivered
    </p>
    <p className="mt-1.5 font-mono text-home-subtle text-mkt-meta">signed for at your address</p>
  </Snippet>,
];

/**
 * A real sequence, laid out differently from every other section: a sticky
 * title column on the left, the four steps as wide cards on the right.
 */
export function Steps({ steps }: { steps: HomeContent["steps"] }) {
  return (
    <Section id="how-it-works" labelledBy="steps-title">
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <SectionHeader label={steps.label} id="steps-title" title={steps.heading} lead={steps.lead} />
            <div className={cn(CARD, "mt-8 flex items-start gap-4 p-5")}>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-home-good/12 text-home-good">
                <RotateCcw className="size-4" aria-hidden />
              </span>
              <p className="text-home-muted text-mkt-small">
                <span className="block font-medium text-home-fg">{steps.fallback.title}</span>
                {steps.fallback.body}
              </p>
            </div>
          </div>
        </div>
        <ol className="flex flex-col gap-3 lg:col-span-7">
          {steps.items.map((s, i) => (
            <li key={s.title} className={cn(CARD, "grid gap-5 p-5 sm:grid-cols-[minmax(0,1fr)_15rem] sm:items-center sm:gap-6 sm:p-6")}>
              <div className="flex gap-4">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-home-fg font-mono font-medium text-home-bg text-mkt-meta tabular-nums">{i + 1}</span>
                <div>
                  <h3 className="text-home-fg text-mkt-h3">{s.title}</h3>
                  <p className="mt-1 text-home-muted text-mkt-small">{s.body}</p>
                </div>
              </div>
              {SNIPPETS[i]}
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}
