import { Check } from "lucide-react";

import { cn } from "@/lib/cn";

import type { OrderRefund } from "../order-view";


const day = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null;

/** Requested -> Sent -> Received, with the reference to quote to a bank or network. */
export function RefundTracker({ refund: r }: { refund: OrderRefund }) {
  const sent = r.status === "processing" || r.status === "completed";
  const steps = [
    { label: "Requested", at: r.requested_at, done: true },
    { label: r.held_for_review && !sent ? "Being checked" : "Sent", at: sent ? r.sent_at : null, done: sent },
    { label: "Received", at: r.completed_at, done: r.status === "completed" },
  ];
  return (
    <section aria-label="Refund progress" className="rounded-card border border-border-card bg-surface p-4">
      <p className="font-bold text-body text-ink">
        Refund {r.code} · <span className="font-mono tabular-nums">GHS {Number(r.amount ?? 0).toLocaleString("en-GH", { minimumFractionDigits: 2 })}</span>
      </p>
      {r.destination_provider ? (
        <p className="text-caption text-secondary-text">
          To {r.destination_provider}
          {r.destination_masked ? ` ${r.destination_masked}` : ""}
        </p>
      ) : null}
      <ol className="mt-3 grid grid-cols-3 gap-2">
        {steps.map((s) => (
          <li key={s.label} className="flex flex-col items-center gap-1 text-center">
            <span className={cn("grid size-7 place-items-center rounded-full border-2", s.done ? "border-signal-good bg-signal-good text-surface" : "border-border-card text-muted")}>
              {s.done ? <Check className="size-4" aria-hidden /> : null}
            </span>
            <span className={cn("font-semibold text-caption", s.done ? "text-ink" : "text-muted")}>{s.label}</span>
            <span className="text-[11px] text-muted">{day(s.at) ?? ""}</span>
          </li>
        ))}
      </ol>
      {r.status === "failed" ? <p className="mt-3 text-caption text-signal-warn">This refund is delayed - our team is on it and will contact you.</p> : null}
      {r.status === "completed" && r.id ? (
        <a href={`/account/refunds/${r.id}/receipt`} className="mt-3 inline-block font-semibold text-accent text-body hover:underline">
          Download refund receipt (PDF)
        </a>
      ) : null}
      {r.reference && sent ? (
        <p className="mt-3 text-caption text-secondary-text">
          Reference: <span className="select-all font-mono text-ink">{r.reference}</span> - quote this to your bank or network if you need to.
        </p>
      ) : null}
    </section>
  );
}
