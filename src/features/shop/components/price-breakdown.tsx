import { ghs } from "@/features/shop/campaign-math";
import type { PriceBreakdown as Breakdown } from "@/features/shop/types";

/**
 * "Where your money goes": how the group price is built - factory, shipping &
 * clearing, duty, VAT, Ekatostore's share - as one bar plus a legend. Percentages
 * by default; exact amounts when Ops sets campaign.price_breakdown = amounts.
 */
const COLOURS: Record<string, string> = {
  factory: "#0f1c33",
  landed: "#0f1c33",
  shipping: "#3b6fd8",
  duty: "#7c8db0",
  vat: "#b6c0d4",
  ekatostore: "#f2b233",
};

export function PriceBreakdown({ data }: { data: Breakdown }) {
  const parts = data.parts.filter((p) => p.percent > 0 || p.key === "ekatostore");
  return (
    <section aria-labelledby="money-goes" className="rounded-card border border-border-card bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="money-goes" className="font-bold text-body-lg text-ink">Where your money goes</h2>
        <p className="whitespace-nowrap font-mono text-caption text-secondary-text tabular-nums">per unit · {ghs(Number(data.price))}</p>
      </div>
      <p className="mt-1 text-body text-secondary-text">No hidden costs: here’s how the group price is built.</p>

      <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full" role="img" aria-label={parts.map((p) => `${p.label} ${p.percent}%`).join(", ")}>
        {parts.map((p) => (
          <span key={p.key} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${p.percent}%`, backgroundColor: COLOURS[p.key] }} />
        ))}
      </div>

      <ul className="mt-4 flex flex-col divide-y divide-border-hairline">
        {parts.map((p) => (
          <li key={p.key} className="flex items-start gap-3 py-2.5">
            <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ backgroundColor: COLOURS[p.key] }} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-body text-ink">{p.label}</span>
              <span className="block text-caption text-secondary-text">{p.hint}</span>
            </span>
            <span className="shrink-0 text-right font-mono tabular-nums">
              <span className="block font-semibold text-body text-ink">{Math.round(p.percent)}%</span>
              {p.amount ? <span className="block text-caption text-secondary-text">{ghs(Number(p.amount))}</span> : null}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-caption text-muted">{data.note}</p>
    </section>
  );
}
