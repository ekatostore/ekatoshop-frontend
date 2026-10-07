/** Proof of delivery: the code the buyer gives at handover - only once they have the item. */
export function HandoverCode({ code }: { code: string }) {
  return (
    <section aria-label="Handover code" className="rounded-card border border-signal-good/40 bg-signal-good/5 p-4">
      <p className="font-bold text-body text-ink">Your order is ready</p>
      <p className="mt-1 text-body text-secondary-text">Give this code to our team when you receive your item - not before.</p>
      <p className="mt-3 text-center font-bold font-mono text-[28px] text-ink tracking-[0.3em] tabular-nums">{code}</p>
    </section>
  );
}
