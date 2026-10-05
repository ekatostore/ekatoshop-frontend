import type { PublicStats } from "@/features/auth/public-info";

import { Container } from "./section";

const cedisCompact = (n: number) => `₵${new Intl.NumberFormat("en-GH", { notation: "compact", maximumFractionDigits: 1 }).format(n)}`;

/** Three live numbers from the shop. Hidden entirely when the stats aren't available. */
export function ProofStrip({ stats }: { stats: PublicStats | null }) {
  if (!stats) return null;
  const figures = [
    { value: cedisCompact(stats.savedByBuyersGhs), label: "saved by buyers against shop prices" },
    { value: `${Math.round(stats.targetHitRate * 100)}%`, label: "of group buys reached their target" },
    { value: String(stats.liveCampaigns), label: stats.liveCampaigns === 1 ? "group buy open right now" : "group buys open right now" },
  ];
  return (
    <section aria-label="Ekatostore in numbers" className="border-lp-border border-y bg-lp-surface/60">
      <Container>
        <dl className="grid divide-lp-border sm:grid-cols-3 sm:divide-x">
          {figures.map((f) => (
            <div key={f.label} className="flex flex-col gap-1 border-lp-border border-b py-6 last:border-b-0 sm:border-b-0 sm:px-8 sm:py-8 sm:first:pl-0">
              <dt className="order-2 text-[15px] text-lp-muted leading-[22px]">{f.label}</dt>
              <dd className="order-1 font-mono font-semibold text-[length:min(32px,8vw)] text-lp-ink leading-[1.15] tracking-[-0.01em] tabular-nums">{f.value}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
