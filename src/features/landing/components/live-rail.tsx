import Link from "next/link";

import { CampaignRow, CampaignTile } from "@/features/shop/components/campaign-ui";
import type { ShopCampaign } from "@/features/shop/types";

import { LANDING } from "../content";
import { Section } from "./section";

export function LiveRail({ campaigns, serverNow }: { campaigns: ShopCampaign[]; serverNow: string }) {
  if (!campaigns.length) return null;
  const c = LANDING.live;
  return (
    <Section
      id="live"
      title={c.title}
      lead={c.lead}
      aside={
        <Link href="/live" data-umami-event="Landing CTA" data-umami-event-place="live-rail" className="shrink-0 font-semibold text-[15px] text-lp-ink underline decoration-lp-border-strong underline-offset-4 hover:decoration-lp-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill">
          {c.all}
        </Link>
      }
    >
      <ul className="flex flex-col gap-3 md:hidden">
        {campaigns.slice(0, 4).map((x, i) => (
          <li key={x.id}>
            <CampaignRow campaign={x} serverNow={serverNow} index={i} />
          </li>
        ))}
      </ul>
      <ul className="hidden gap-5 md:grid md:grid-cols-2 lg:grid-cols-3">
        {campaigns.map((x, i) => (
          <li key={x.id} className="flex">
            <div className="flex w-full flex-col *:flex-1">
              <CampaignTile campaign={x} serverNow={serverNow} index={i} />
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
