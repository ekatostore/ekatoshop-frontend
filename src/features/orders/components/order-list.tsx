"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";

import { Thumb } from "@/features/account/components/ui";
import { clock, dayMonth, split, words } from "@/features/shop/campaign-math";
import { Chip, ProgressTicks, useServerNow } from "@/features/shop/components/campaign-ui";
import { cn } from "@/lib/cn";

import type { OrderCardVM } from "../order-cards";
import { CancelSheet } from "./cancel-sheet";

const btn = "inline-flex h-10 items-center justify-center rounded-btn px-4 font-bold text-body transition-transform active:scale-[0.98]";

function Countdown({ deadline, serverNow, style }: { deadline: string; serverNow: string; style: "words" | "clock" }) {
  const now = useServerNow(serverNow, style === "clock" ? 1000 : 30_000);
  const ms = Date.parse(deadline) - now.getTime();
  if (ms <= 0) return <span>closed</span>;
  const s = split(ms);
  return <span suppressHydrationWarning>{style === "clock" ? `closes ${s.days ? words(ms) : clock(ms)}` : words(ms)}</span>;
}

function Progress({ vm, serverNow, mobile }: { vm: OrderCardVM; serverNow: string; mobile: boolean }) {
  const p = vm.progress;
  if (!p) return null;
  const reached = p.committed >= p.target;
  return (
    <div className={cn("flex flex-col gap-1.5", !mobile && "w-[200px]")}>
      <ProgressTicks value={p.committed / Math.max(1, p.target)} tone={reached ? "good" : p.tone} className="h-2.5" />
      <div className="flex justify-between gap-2 font-mono text-caption">
        <span className="font-semibold text-ink">{p.committed} / {p.target}{mobile ? " units" : ""}</span>
        {reached ? (
          <span className="text-accent">{mobile ? "in production" : ""}{vm.eta ? `${mobile ? " · " : ""}est. ${dayMonth(vm.eta)}` : ""}</span>
        ) : p.deadline ? (
          <span className="text-callout-warn-fg"><Countdown deadline={p.deadline} serverNow={serverNow} style={mobile ? "clock" : "words"} /></span>
        ) : null}
      </div>
    </div>
  );
}

function Stages({ vm }: { vm: OrderCardVM }) {
  if (!vm.stages) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-5 gap-1.5" aria-hidden>
        {vm.stages.map((s, i) => (
          <span key={s.key} className={cn("eka-grow h-1.5 rounded-full", s.state === "done" ? "bg-signal-good" : s.state === "current" ? "bg-accent" : "bg-border")} style={{ animationDelay: `${i * 80}ms` }} />
        ))}
      </div>
      {vm.shipLine ? <p className="font-mono text-caption text-accent">{vm.shipLine}</p> : null}
    </div>
  );
}

export function OrderList({ cards, serverNow }: { cards: OrderCardVM[]; serverNow: string }) {
  const [cancel, setCancel] = useState<OrderCardVM | null>(null);
  return (
    <>
      <ul className="flex flex-col gap-3">
        {cards.map((vm, i) => {
          const detail = `/orders/${vm.id}`;
          const track = vm.stages ? `/orders/${vm.id}/tracking` : detail;
          return (
            <li key={vm.id} className="eka-rise" style={{ "--i": Math.min(i, 8) } as CSSProperties}>
              {/* Phone card */}
              <article className={cn("relative flex flex-col gap-3 rounded-card border border-border-card bg-surface p-4 md:hidden", vm.failed || (vm.group === "refunds" && vm.refundLine) ? "border-danger/30" : "border-border-card")}>
                <div className="flex items-center justify-between gap-2">
                  <Chip tone={vm.pill.tone}>{vm.pill.label}</Chip>
                  <span className="font-mono text-caption text-muted">#{vm.code}</span>
                </div>
                <div className="flex gap-3">
                  <Thumb src={vm.image} className="size-14" />
                  <div className="min-w-0">
                    <h3 className="font-bold text-body-lg text-ink leading-6">
                      <Link href={detail} className="after:absolute after:inset-0">{vm.title}</Link>
                    </h3>
                    <p className="font-mono text-caption text-secondary-text">{vm.metaMobile}</p>
                  </div>
                </div>
                <Progress vm={vm} serverNow={serverNow} mobile />
                <Stages vm={vm} />
                {vm.refundLine ? <p className="font-mono text-caption text-danger">{vm.refundLine}</p> : null}
              </article>

              {/* Desktop row */}
              <article className={cn("relative hidden items-center gap-5 rounded-card border border-border-card bg-surface p-4 transition-shadow hover:shadow-md md:flex", vm.failed ? "border-danger/30" : "border-border-card")}>
                <Thumb src={vm.image} className="size-14" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-bold text-body-lg text-ink"><Link href={detail} className="after:absolute after:inset-0">{vm.title}</Link></h3>
                    <Chip tone={vm.pill.tone}>{vm.pill.label}</Chip>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-caption text-secondary-text">{vm.meta}</p>
                </div>
                <div className="hidden lg:block">
                  {vm.progress ? <Progress vm={vm} serverNow={serverNow} mobile={false} /> : vm.stages ? <div className="w-[200px]"><Stages vm={vm} /></div> : null}
                </div>
                <div className="relative z-[1] flex shrink-0 gap-2">
                  {vm.group === "refunds" ? (
                    <>
                      <Link href={`/support?order=${vm.id}`} className={cn(btn, "border border-border bg-surface text-ink hover:bg-background-modal")}>Ask about refund</Link>
                      <Link href={detail} className={cn(btn, "bg-primary text-primary-foreground")}>View</Link>
                    </>
                  ) : (
                    <>
                      {vm.canCancel ? (
                        <button type="button" onClick={() => setCancel(vm)} className={cn(btn, "border border-border bg-surface text-ink hover:bg-background-modal")}>Cancel</button>
                      ) : vm.group === "open" ? (
                        <span className={cn(btn, "cursor-default border border-border-card bg-background-modal text-muted")} title="The supplier order is placed - it can’t be cancelled now">Locked in</span>
                      ) : null}
                      <Link href={vm.group === "completed" ? detail : track} className={cn(btn, "bg-primary text-primary-foreground")}>{vm.group === "completed" ? "View" : "Track"}</Link>
                    </>
                  )}
                </div>
              </article>
            </li>
          );
        })}
      </ul>
      <CancelSheet facts={cancel?.cancel ?? null} open={Boolean(cancel)} onClose={() => setCancel(null)} />
    </>
  );
}
