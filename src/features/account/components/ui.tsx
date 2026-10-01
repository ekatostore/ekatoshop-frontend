"use client";

import { Check, Info, MoreHorizontal, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { dayMonth } from "@/features/shop/campaign-math";
import type { Step } from "@/features/orders/order-view";
import { cn } from "@/lib/cn";

/* ───────── Cards & notes ───────── */

export function Panel({ title, action, children, className, index }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; index?: number }) {
  return (
    <section
      className={cn("eka-rise rounded-card border border-border-card bg-surface p-4 lg:p-5", className)}
      style={index !== undefined ? ({ "--i": index } as CSSProperties) : undefined}
    >
      {title || action ? (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title ? <h2 className="font-bold text-body-lg text-ink">{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function InfoNote({ children, tone = "info", className }: { children: ReactNode; tone?: "info" | "warn" | "bad"; className?: string }) {
  const tones = {
    info: "border-accent/25 bg-accent/5 text-accent",
    warn: "border-callout-warn-border bg-callout-warn text-callout-warn-fg",
    bad: "border-danger/25 bg-danger/10 text-danger",
  };
  return (
    <p className={cn("flex gap-2.5 rounded-card border px-4 py-3 text-body", tones[tone], className)}>
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function Thumb({ src, className }: { src?: string | null; className?: string }) {
  return (
    <span className={cn("block shrink-0 overflow-hidden rounded-box", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote CDN URLs
        <img src={src} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <span aria-hidden className="eka-hatch block size-full bg-background-modal" />
      )}
    </span>
  );
}

/* ───────── Timelines ───────── */

const when = (s: Step) => (s.date ? `${s.estimated ? "est. " : ""}${dayMonth(s.date)}` : "");

/**
 * Vertical timeline (phone order, refund and journey designs). `accent` is the
 * colour of the step in progress: blue for shipping, amber for refunds.
 */
/**
 * `extras`: content shown under a step, keyed by step key. Ready-made nodes, not a
 * function - this is a client component, and a server page can't pass it functions.
 */
export function VStepper({ steps, accent = "info", extras }: { steps: Step[]; accent?: "info" | "warn"; extras?: Partial<Record<string, ReactNode>> }) {
  const cur = accent === "info" ? { box: "bg-accent", ring: "ring-accent/20", text: "text-accent", line: "bg-accent" } : { box: "bg-signal-warn", ring: "ring-signal-warn/25", text: "text-callout-warn-fg", line: "bg-signal-warn" };
  return (
    <ol className="flex flex-col">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        const next = steps[i + 1];
        const line = s.state === "failed" ? "bg-signal-bad" : s.state === "done" ? (next?.state === "current" ? cur.line : next?.state === "failed" ? "bg-signal-bad" : "bg-signal-good") : "bg-border";
        return (
          <li key={s.key} className="eka-rise relative flex gap-3" style={{ "--i": i } as CSSProperties}>
            <div className="flex flex-col items-center">
              {s.state === "done" ? (
                <span className="grid size-6 place-items-center rounded-full bg-signal-good text-on-solid"><Check className="size-3.5" strokeWidth={3} aria-hidden /></span>
              ) : s.state === "failed" ? (
                <span className="grid size-6 place-items-center rounded-full bg-signal-bad text-on-solid"><X className="size-3.5" strokeWidth={3} aria-hidden /></span>
              ) : s.state === "current" ? (
                <span className={cn("eka-glow size-6 rounded-[6px] ring-4", cur.box, cur.ring)} aria-hidden />
              ) : (
                <span className="size-6 rounded-full border-2 border-border bg-surface" aria-hidden />
              )}
              {!last ? <span aria-hidden className={cn("my-1 w-0.5 flex-1 rounded-full", line)} /> : null}
            </div>
            <div className={cn("min-w-0 flex-1", !last && "pb-5")}>
              <p className={cn("font-bold text-body leading-6", s.state === "current" ? cur.text : s.state === "failed" ? "text-danger" : s.state === "upcoming" ? "text-muted" : "text-ink")}>
                {s.label}
                <span className="sr-only"> ({s.state === "done" ? "done" : s.state === "current" ? "in progress" : s.state === "failed" ? "failed" : "not yet"})</span>
              </p>
              {s.detail || s.date ? <p className="text-caption text-secondary-text">{s.detail ?? when(s)}</p> : null}
              {extras?.[s.key] ?? null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Horizontal five-segment bar with labels (desktop order + tracking designs). */
export function SegmentBar({ steps, compact = false }: { steps: Step[]; compact?: boolean }) {
  return (
    <ol className={cn("grid gap-1.5", compact ? "grid-cols-5" : "grid-cols-2 gap-y-4 sm:grid-cols-5")} aria-label="Progress">
      {steps.map((s, i) => (
        <li key={s.key} className="flex min-w-0 flex-col gap-1.5">
          <span
            aria-hidden
            className={cn("eka-grow h-1.5 rounded-full", s.state === "done" ? "bg-signal-good" : s.state === "current" ? "bg-accent" : s.state === "failed" ? "bg-signal-bad" : "bg-border")}
            style={{ animationDelay: `${i * 90}ms` }}
          />
          {!compact ? (
            <>
              <span className={cn("truncate font-semibold text-caption", s.state === "done" ? "text-signal-good" : s.state === "current" ? "text-accent" : s.state === "failed" ? "text-danger" : "text-muted")}>
                {s.label}
                <span className="sr-only"> ({s.state})</span>
              </span>
              <span className="truncate font-mono text-caption text-secondary-text">{s.detail && s.state !== "upcoming" ? (s.date ? `${dayMonth(s.date)} · ${s.detail}` : s.detail) : when(s) || "-"}</span>
            </>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

/* ───────── Controls ───────── */

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50", checked ? "bg-signal-good" : "bg-border")}
    >
      <span aria-hidden className={cn("absolute top-1 left-1 size-5 rounded-full bg-toggle-knob shadow transition-transform duration-200 ease-out", checked && "translate-x-5")} />
    </button>
  );
}

/** "⋯" menu with a few actions. Closes on outside tap and Esc. */
export function KebabMenu({ label, items }: { label: string; items: Array<{ label: string; onSelect: () => void; danger?: boolean }> }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", off);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", off);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="grid size-9 place-items-center rounded-btn text-muted hover:bg-background-modal hover:text-ink">
        <MoreHorizontal className="size-5" aria-hidden />
      </button>
      {open ? (
        <div id={id} role="menu" className="eka-dialog absolute top-full right-0 z-20 mt-1 min-w-[10rem] overflow-hidden rounded-box border border-border-card bg-surface py-1 shadow-modal">
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                it.onSelect();
              }}
              className={cn("block w-full px-4 py-2.5 text-left font-medium text-body hover:bg-background-modal", it.danger ? "text-danger" : "text-ink")}
            >
              {it.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
