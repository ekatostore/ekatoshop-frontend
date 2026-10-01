import { ArrowRight, Users } from "lucide-react";
import Link from "next/link";

import { listDemand } from "../queries";
import { priceText } from "./demand-list";

/** Dashboard card: the most-asked requests still waiting on a decision. Hidden when there are none. */
export async function TopRequests() {
  const list = await listDemand({ status: "active", ordering: "people" }).catch(() => null);
  const rows = list?.results.slice(0, 5) ?? [];
  if (!rows.length) return null;
  return (
    <section className="rounded-card border border-border-card bg-surface">
      <header className="flex items-center justify-between gap-3 border-border-hairline border-b px-4 py-3">
        <div>
          <h2 className="font-semibold text-title text-ink">Top requests</h2>
          <p className="text-caption text-secondary-text">What buyers are asking for that we don’t sell yet.</p>
        </div>
        <Link href="/ops/campaigns/requests" className="inline-flex shrink-0 items-center gap-1 font-medium text-accent text-body hover:underline">
          All requests{list && list.count > rows.length ? ` (${list.count})` : ""} <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </header>
      <ul className="divide-y divide-border-hairline">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/ops/campaigns/requests/${r.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-background-modal focus-visible:bg-background-modal focus-visible:outline-none">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-body text-ink">{r.product_text}</span>
                <span className="block font-mono text-caption text-secondary-text">{priceText(r.price)}</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-background-modal px-2.5 py-1 font-mono font-semibold text-caption text-ink">
                <Users className="size-3.5" aria-hidden /> {r.people}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
