import Link from "next/link";

import { requestStatus } from "@/features/shop/request-status";
import { RestockRemove } from "@/features/shop/components/restock-remove";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { fetchCampaign } from "@/features/shop/queries";
import { fetchMyRequests, fetchRestocks } from "@/features/shop/server";
import { cn } from "@/lib/cn";
import { dayMonth } from "@/features/shop/campaign-math";

export const dynamic = "force-dynamic";
export const metadata = { title: "My requests" };

const day = (iso: string) => dayMonth(iso);

/** My requests (design): Requests · Notify me. */
export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab === "notify" ? "notify" : "requests";
  const [requests, restocks] = await Promise.all([fetchMyRequests(), fetchRestocks()]);
  // Restock rows carry ids only - look the campaign titles up (a handful at most).
  const titles = new Map<string, string>();
  if (tab === "notify") {
    const found = await Promise.all(restocks.filter((r) => r.campaign).slice(0, 20).map((r) => fetchCampaign(r.campaign as string).catch(() => null)));
    for (const c of found) if (c) titles.set(c.id, c.product_title || c.title);
  }
  const pill = (on: boolean) => cn("inline-flex h-9 items-center rounded-full px-4 font-semibold text-body transition-colors", on ? "bg-primary text-primary-foreground" : "border border-border bg-surface text-secondary-text");

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3">
      <MobileBar title="My requests" backHref="/account" right={<Link href="/requests/new" className="px-3 font-semibold text-accent text-body">New</Link>} />
      <div className="hidden items-center justify-between lg:flex">
        <h1 className="font-bold text-display-lg lg:text-[1.75rem] lg:leading-[inherit] text-ink">My requests</h1>
        <Link href="/requests/new" className="inline-flex h-10 items-center rounded-btn bg-primary px-4 font-semibold text-body text-primary-foreground">Request a product</Link>
      </div>
      <nav aria-label="Requests" className="flex gap-2">
        <Link href="/requests" aria-current={tab === "requests" ? "page" : undefined} className={pill(tab === "requests")}>Requests ({requests.length})</Link>
        <Link href="/requests?tab=notify" aria-current={tab === "notify" ? "page" : undefined} className={pill(tab === "notify")}>Notify me ({restocks.length})</Link>
      </nav>

      {tab === "requests" ? (
        requests.length === 0 ? (
          <div className="rounded-card border border-border-card bg-surface p-8 text-center">
            <p className="font-semibold text-body-lg text-ink">No requests yet</p>
            <p className="mt-1 text-body text-secondary-text">Can’t find something? Ask for it and we’ll look for a supplier.</p>
            <Link href="/requests/new" className="mt-4 inline-flex h-11 items-center rounded-btn bg-primary px-5 font-semibold text-body text-primary-foreground">Request a product</Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {requests.map((r, i) => {
              const s = requestStatus(r.status, Boolean(r.campaign));
              return (
                <li key={r.id} className="eka-rise rounded-card border border-border-card bg-surface p-4" style={{ ["--i" as string]: Math.min(i, 8) }}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-body-lg text-ink">{r.product_text}</p>
                      <p className="mt-0.5 text-body text-secondary-text">
                        {r.campaign ? `Opened ${day(r.campaign.opened_at)} · ₵${Number(r.campaign.unit_price_ghs).toLocaleString("en-GH")}` : typeof r.people_asking === "number" ? `${r.people_asking} ${r.people_asking === 1 ? "person" : "people"} asking` : `Requested ${day(r.created_at)}`}
                      </p>
                    </div>
                    <span className={cn("shrink-0 rounded-[6px] px-2 py-1 font-semibold text-caption", s.tone)}>{s.label}</span>
                  </div>
                  {!r.campaign && r.expires_at && r.status === "sourcing" ? <p className="mt-1 text-caption text-muted">Kept until {day(r.expires_at)}</p> : null}
                  {r.campaign && r.status !== "closed" ? (
                    <Link href={`/campaigns/${r.campaign.id}?join=1`} className="mt-3 inline-flex h-12 w-full items-center justify-center rounded-btn bg-primary font-bold text-body-lg text-primary-foreground">Join pre-order</Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )
      ) : null}
      {tab === "requests" && requests.length ? <p className="py-2 text-center text-caption text-muted">Requests are kept for 90 days.</p> : null}
      {tab === "requests" ? null : restocks.length === 0 ? (
        <div className="rounded-card border border-border-card bg-surface p-8 text-center">
          <p className="font-semibold text-body-lg text-ink">No alerts set</p>
          <p className="mt-1 text-body text-secondary-text">Tap “Notify me” on a closed campaign and we’ll text you when it reopens.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {restocks.map((r, i) => (
            <li key={r.id} className="eka-rise flex items-center justify-between gap-3 rounded-card border border-border-card bg-surface p-4" style={{ ["--i" as string]: Math.min(i, 8) }}>
              <div className="min-w-0">
                <p className="truncate font-bold text-body-lg text-ink">{(r.campaign && titles.get(r.campaign)) || "A closed campaign"}</p>
                <p className="text-body text-secondary-text">We’ll {r.channel === "whatsapp" ? "WhatsApp" : "text"} you when it reopens · since {day(r.created_at)}</p>
              </div>
              <RestockRemove id={r.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
