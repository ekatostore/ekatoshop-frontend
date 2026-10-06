import { Zap } from "lucide-react";
import Link from "next/link";

/**
 * One-tap re-join for returning buyers with a saved address AND a default saved
 * MoMo wallet: everything is spelled out on the button (that tap is the
 * consent); checkout opens prefilled and starts the MoMo prompt itself; the PIN
 * on their phone is the second, deliberate tap. Anything missing -> normal checkout.
 */
export function QuickJoin({ campaignId, price, wallet, place }: { campaignId: string; price: string; wallet: string; place: string }) {
  return (
    <Link
      href={`/checkout?campaign=${encodeURIComponent(campaignId)}&qty=1&quick=1`}
      data-needs-network
      className="flex items-center gap-3 rounded-card border border-[#f2b233]/50 bg-[#f2b233]/10 px-4 py-3 transition-colors hover:bg-[#f2b233]/20"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#f2b233] text-[#0f1c33]" aria-hidden>
        <Zap className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-body text-ink">
          Quick join · <span className="whitespace-nowrap font-mono tabular-nums">{price}</span>
        </span>
        <span className="block truncate text-caption text-secondary-text">1 unit · MoMo {wallet} · to {place}</span>
      </span>
    </Link>
  );
}
