import { notFound } from "next/navigation";

import { PriceLadder } from "@/features/landing/components/price-ladder";
import { CampaignRow, CampaignTile } from "@/features/shop/components/campaign-ui";
import { SavedList } from "@/features/shop/components/saved-list";
import type { SavedCampaign, ShopCampaign } from "@/features/shop/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Layout stress test", robots: { index: false, follow: false } };

/**
 * Dev-only layout stress test (404s in production). Real components filled with
 * extreme content - a 200-character title, a 70-character word with no spaces,
 * a long link, GHS 9,999,999.99 - next to a normal example.
 *
 * Open /dev/stress: three frames at 320 / 360 / 390 px, each its own viewport so
 * the real phone breakpoints apply. Nothing should run off the right edge, and no
 * frame should scroll sideways. /dev/stress?frame=1 shows one frame on its own.
 */
const NOW = "2026-10-05T12:00:00Z";
const LONG_TITLE =
  "Apple MacBook Pro 16-inch M5 Max with 18-core CPU, 40-core GPU, 48GB unified memory, 2TB SSD, Space Black, Nano-texture display, 140W USB-C power adapter";
const NO_SPACES = "XPS13-9350-i7-32GB-1TB-OLED-TOUCH-SILVER-INTERNATIONAL-VERSION-WITH-CHARGER";
const LONG_LINK = "https://www.example-supplier.com/products/category/laptops/xps-13-9350?variant=32gb-1tb-oled&ref=ekatostore";

function campaign(over: Partial<ShopCampaign>): ShopCampaign {
  return {
    id: "c-normal",
    code: "2041",
    title: "HP 250 G9 Laptop",
    description: "15.6-inch, Core i5, 8GB RAM.",
    status: "live",
    moq_target: 50,
    committed_units: 31,
    progress: 0.62,
    per_buyer_cap: null,
    deadline: "2026-10-14T23:59:00Z",
    keep_selling_after_moq: false,
    product_title: "HP 250 G9 Laptop",
    product_specs: null,
    category_id: "cat",
    category_name: "Laptops",
    tiers: [
      { id: "t1", label: "Tier 1", sequence: 1, unit_price_ghs: "4250", min_quantity: 1, max_quantity: 49 },
      { id: "t2", label: "Tier 2", sequence: 2, unit_price_ghs: "3990", min_quantity: 50, max_quantity: null },
    ],
    images: [],
    retail_price_ghs: "5000",
    ...over,
  } as ShopCampaign;
}

const EXTREME = campaign({
  id: "c-extreme",
  code: "9999",
  title: LONG_TITLE,
  product_title: NO_SPACES,
  moq_target: 10000,
  committed_units: 9999,
  progress: 0.9999,
  retail_price_ghs: "12999999.99",
  tiers: [
    { id: "x1", label: "Tier 1", sequence: 1, unit_price_ghs: "9999999.99", min_quantity: 1, max_quantity: 999 },
    { id: "x2", label: "Tier 2", sequence: 2, unit_price_ghs: "9499999.99", min_quantity: 1000, max_quantity: 4999 },
    { id: "x3", label: "Tier 3", sequence: 3, unit_price_ghs: "8999999.99", min_quantity: 5000, max_quantity: null },
  ],
} as Partial<ShopCampaign>);

const SAVED: SavedCampaign[] = [
  {
    id: "s1",
    campaign: "c-extreme",
    campaign_title: `${NO_SPACES} ${LONG_TITLE}`,
    created_at: NOW,
    campaign_card: { id: "c-extreme", code: "9999", status: "live", unit_price_ghs: "9999999.99", committed_units: 9999, moq_target: 10000, deadline: "2026-10-14T23:59:00Z", closed_at: null, image_url: null },
  },
];

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-mono font-semibold text-caption text-muted uppercase tracking-[0.1em]">{title}</h2>
      {children}
    </section>
  );
}

function Content() {
  return (
    <main className="mx-auto flex w-full max-w-desktop-frame flex-col gap-8 px-4 py-6">
      <Block title="Campaign tiles">
        <div className="grid gap-3 sm:grid-cols-2">
          <CampaignTile campaign={campaign({})} serverNow={NOW} />
          <CampaignTile campaign={EXTREME} serverNow={NOW} />
        </div>
      </Block>
      <Block title="Campaign rows">
        <ul className="flex flex-col gap-3">
          <CampaignRow campaign={campaign({})} serverNow={NOW} />
          <CampaignRow campaign={EXTREME} serverNow={NOW} />
        </ul>
      </Block>
      <Block title="Price ladder">
        <PriceLadder
          tiers={EXTREME.tiers.map((t) => ({ min: t.min_quantity ?? 1, max: t.max_quantity, price: Number(t.unit_price_ghs) }))}
          shopPrice={12999999.99}
          product={`${NO_SPACES} - ${LONG_TITLE}`}
          label="People in the group"
        />
      </Block>
      <Block title="Saved card">
        <SavedList initial={SAVED} serverNow={NOW} />
      </Block>
      <Block title="Plain text">
        <div className="rounded-card border border-border-card bg-surface p-4 text-body">
          <p className="font-semibold">{NO_SPACES}</p>
          <p className="mt-2 text-secondary-text">{LONG_LINK}</p>
          <p className="mt-2 font-mono text-display tabular-nums">GHS 9,999,999.99</p>
        </div>
      </Block>
    </main>
  );
}

export default async function StressPage({ searchParams }: { searchParams: Promise<{ frame?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  if ((await searchParams).frame) return <Content />;
  return (
    <div className="flex flex-col gap-4 p-6">
      <div>
        <h1 className="font-bold text-ink text-title">Layout stress test</h1>
        <p className="text-body text-secondary-text">
          Real components with extreme content at phone widths. Nothing should run off the right edge, and no frame should scroll sideways.
        </p>
      </div>
      <div className="flex gap-6 overflow-x-auto pb-4">
        {[320, 360, 390].map((w) => (
          <div key={w} className="flex shrink-0 flex-col gap-2">
            <p className="font-mono text-caption text-muted">{w}px</p>
            <iframe title={`${w}px`} src="/dev/stress?frame=1" style={{ width: w, height: 2600 }} className="rounded-[18px] border border-border-card bg-background-mobile" />
          </div>
        ))}
      </div>
    </div>
  );
}
