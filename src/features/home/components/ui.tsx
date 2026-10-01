import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Primitives for the homepage: 1px borders, one accent, mono metadata. */

export function Cta({ href, variant = "primary", children, className }: { href: string; variant?: "primary" | "secondary"; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 font-medium text-[14px] tracking-[-0.01em] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-home-accent focus-visible:outline-offset-2",
        variant === "primary"
          ? "bg-home-fg text-home-bg shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_1px_2px_rgb(15_23_42/0.2)] hover:bg-home-fg/85"
          : "bg-home-surface text-home-fg shadow-home hover:shadow-home-lg",
        className,
      )}
    >
      {children}
    </Link>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-grid h-5 min-w-5 place-items-center rounded-[5px] border border-home-border bg-home-raised px-1 font-mono text-[11px] text-home-subtle shadow-[inset_0_-1px_0_var(--h-border)]">{children}</kbd>;
}

export type DotTone = "good" | "warn" | "accent" | "faint";
const DOT: Record<DotTone, string> = { good: "bg-home-good", warn: "bg-home-warn", accent: "bg-home-accent", faint: "bg-home-faint" };

/** Status dot. `live` adds one soft ring - only for something that is actually in progress. */
export function Dot({ tone, live = false }: { tone: DotTone; live?: boolean }) {
  return (
    <span aria-hidden className="relative inline-flex size-1.5 shrink-0">
      {live ? <span className={cn("eka-ping absolute inset-0 rounded-full", DOT[tone])} /> : null}
      <span className={cn("relative size-1.5 rounded-full", DOT[tone])} />
    </span>
  );
}

export function Bar({ value, tone = "accent", className }: { value: number; tone?: "accent" | "good"; className?: string }) {
  return (
    <span aria-hidden className={cn("block h-1 overflow-hidden rounded-full bg-home-inset", className)}>
      <span className={cn("block h-full rounded-full transition-[width] duration-300", tone === "good" ? "bg-home-good" : "bg-home-accent")} style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} />
    </span>
  );
}

export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("font-mono text-home-subtle text-mkt-meta uppercase tracking-[0.12em]", className)}>{children}</p>;
}

/** Monospaced tag (soft fill): order numbers, states, method names. */
export function Tag({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "accent" }) {
  return (
    <span className={cn("inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-mkt-meta", tone === "good" ? "bg-home-good/12 text-home-good" : tone === "accent" ? "bg-home-accent-soft text-home-accent" : "bg-home-raised text-home-subtle")}>
      {children}
    </span>
  );
}

/** A white card with soft depth and no outline. */
export const CARD = "rounded-2xl bg-home-surface shadow-home";

export function Section({ id, labelledBy, className, children }: { id?: string; labelledBy: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={cn("scroll-mt-20 px-5 py-16 sm:py-20 lg:px-6 lg:py-24", className)}>
      <div className="mx-auto max-w-desktop-frame">{children}</div>
    </section>
  );
}

/** Section heading, stacked on the left: label, title, then the lead. */
export function SectionHeader({ label, id, title, lead, className }: { label: string; id: string; title: string; lead?: string; className?: string }) {
  return (
    <div className={cn("max-w-[40rem]", className)}>
      <Label>{label}</Label>
      <h2 id={id} className="mt-4 text-balance text-home-fg text-mkt-h2">
        {title}
      </h2>
      {lead ? <p className="mt-4 max-w-[34rem] text-home-muted text-mkt-lead">{lead}</p> : null}
    </div>
  );
}
