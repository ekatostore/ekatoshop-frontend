import { Camera, Link2, Users } from "lucide-react";
import Link from "next/link";

import { Pill } from "@/components/ui";
import { dayMonth } from "@/features/shop/campaign-math";
import { cn } from "@/lib/cn";

import { STATUS_TONE, type DemandRow } from "../types";

const cedi = (v: string | null) => (v ? `₵${Number(v).toLocaleString("en-GH", { maximumFractionDigits: 0 })}` : null);

/** "₵900–1,100 (3 offers)" or "₵950" or "No price given". */
export function priceText(p: DemandRow["price"]): string {
  if (!p.count || !p.min) return "No price given";
  const lo = cedi(p.min);
  const hi = cedi(p.max);
  const range = lo === hi ? lo : `${lo}–${hi?.replace("₵", "")}`;
  return p.count > 1 ? `${range} · ${p.count} offers` : `${range}`;
}

/** Demand groups as cards: most-asked first. */
export function DemandList({ rows, empty }: { rows: DemandRow[]; empty: string }) {
  if (!rows.length) {
    return <p className="rounded-card border border-border-card bg-surface px-5 py-10 text-center text-body text-secondary-text">{empty}</p>;
  }
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r, i) => (
        <li key={r.id} className="eka-rise" style={{ ["--i" as string]: Math.min(i, 8) }}>
          <Link
            href={`/ops/campaigns/requests/${r.id}`}
            className="group flex items-center gap-4 rounded-card border border-border-card bg-surface p-3.5 transition-[border-color,box-shadow] hover:border-border hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background-mobile sm:p-4"
          >
            <span className="relative size-14 shrink-0 overflow-hidden rounded-box border border-border-hairline bg-background-modal">
              {r.photos[0] ? (
                // eslint-disable-next-line @next/next/no-img-element -- Cloudinary URL
                <img src={r.photos[0]} alt="" className="size-full object-cover" />
              ) : (
                <span className="grid size-full place-items-center text-muted">
                  <Camera className="size-5" aria-hidden />
                </span>
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="truncate font-semibold text-body-lg text-ink group-hover:underline">{r.product_text}</span>
                <Pill tone={STATUS_TONE[r.status]}>{r.status_label}</Pill>
                {r.campaign ? <span className="font-mono text-caption text-secondary-text">→ {r.campaign.code}</span> : null}
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-secondary-text">
                <span className="font-mono">{priceText(r.price)}</span>
                <span className="font-mono">{r.total_quantity} unit{r.total_quantity === 1 ? "" : "s"} wanted</span>
                <span>last asked {dayMonth(r.last_at)}</span>
                {r.link ? (
                  <span className="inline-flex items-center gap-1">
                    <Link2 className="size-3" aria-hidden /> link
                  </span>
                ) : null}
                {r.variants.length > 1 ? <span className="truncate">also: “{r.variants.slice(1, 3).join("”, “")}”</span> : null}
              </span>
            </span>
            <span className={cn("flex shrink-0 flex-col items-center rounded-box px-3 py-1.5", r.people >= 5 ? "bg-pill-good text-pill-good-fg" : "bg-background-modal text-ink")}>
              <span className="flex items-center gap-1 font-bold font-mono text-heading tabular-nums">
                <Users className="size-4" aria-hidden />
                {r.people}
              </span>
              <span className="text-[10px] uppercase tracking-wide">asking</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
