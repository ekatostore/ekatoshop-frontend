import { Bell, Check, ExternalLink, PackageSearch, Plus, Users } from "lucide-react";
import Link from "next/link";

import { Thumb } from "@/features/account/components/ui";
import { dayMonth } from "@/features/shop/campaign-math";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { RestockRemove } from "@/features/shop/components/restock-remove";
import { fetchCampaign } from "@/features/shop/queries";
import { linkHost, REQUEST_STEPS, requestHint, requestStatus, requestSteps, type StepState } from "@/features/shop/request-status";
import { fetchMyRequests, fetchRestocks, type ProductRequestRow } from "@/features/shop/server";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "My requests" };

const day = (iso: string) => dayMonth(iso);
const cedis = (v: string | number) => `₵${Math.round(Number(v)).toLocaleString("en-GH")}`;

const primaryBtn = "inline-flex items-center justify-center gap-1.5 rounded-btn bg-primary font-semibold text-primary-foreground transition-opacity hover:opacity-90";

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

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <MobileBar title="My requests" backHref="/account" right={<Link href="/requests/new" className="px-3 font-semibold text-accent text-body">New</Link>} />

      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="hidden font-bold text-ink text-display-lg lg:block lg:text-[1.75rem] lg:leading-tight">My requests</h1>
          <p className="max-w-md text-body text-secondary-text lg:mt-1">
            Ask for products we don’t sell yet. When a supplier is found, we open a group buy and let you know.
          </p>
        </div>
        <Link href="/requests/new" className={cn(primaryBtn, "hidden h-10 px-4 text-body lg:inline-flex")}>
          <Plus className="size-4" aria-hidden /> Request a product
        </Link>
      </header>

      <nav aria-label="Requests" className="flex w-full gap-1 rounded-full border border-border-card bg-surface p-1 sm:w-fit">
        <TabLink href="/requests" on={tab === "requests"} label="Requests" count={requests.length} />
        <TabLink href="/requests?tab=notify" on={tab === "notify"} label="Notify me" count={restocks.length} />
      </nav>

      {tab === "requests" ? (
        requests.length === 0 ? (
          <Empty
            icon={<PackageSearch className="size-6" aria-hidden />}
            title="No requests yet"
            body="Can’t find something? Ask for it and we’ll look for a supplier. If we find one, we open a group buy."
            action={<Link href="/requests/new" className={cn(primaryBtn, "mt-5 h-11 px-5 text-body")}><Plus className="size-4" aria-hidden /> Request a product</Link>}
          />
        ) : (
          <>
            <ul className="flex flex-col gap-3">
              {requests.map((r, i) => <RequestCard key={r.id} r={r} index={i} />)}
            </ul>
            <p className="pt-1 text-center text-caption text-muted">Requests are kept for 90 days. The more people ask for something, the sooner we look for it.</p>
          </>
        )
      ) : restocks.length === 0 ? (
        <Empty
          icon={<Bell className="size-6" aria-hidden />}
          title="No alerts set"
          body="On a group buy that has closed, tap “Notify me” and we’ll text you if it opens again."
          action={<Link href="/live" className="mt-5 font-semibold text-accent text-body hover:underline">Browse live group buys</Link>}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {restocks.map((r, i) => (
            <li key={r.id} className="eka-rise flex items-center gap-3.5 rounded-card border border-border-card bg-surface p-4" style={{ ["--i" as string]: Math.min(i, 8) }}>
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-background-modal text-secondary-text">
                <Bell className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-body-lg text-ink">{(r.campaign && titles.get(r.campaign)) || "A closed group buy"}</p>
                <p className="text-body text-secondary-text">
                  We’ll {r.channel === "whatsapp" ? "WhatsApp" : "text"} you when it reopens · since {day(r.created_at)}
                </p>
              </div>
              <RestockRemove id={r.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TabLink({ href, on, label, count }: { href: string; on: boolean; label: string; count: number }) {
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={cn(
        "inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-full px-4 font-semibold text-body transition-colors sm:flex-none",
        on ? "bg-primary text-primary-foreground" : "text-secondary-text hover:text-ink",
      )}
    >
      {label}
      <span className={cn("min-w-5 rounded-full px-1.5 font-mono text-caption leading-5", on ? "ring-1 ring-current ring-inset" : "bg-background-modal")}>{count}</span>
    </Link>
  );
}

function Empty({ icon, title, body, action }: { icon: React.ReactNode; title: string; body: string; action: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-card border border-border-card bg-surface px-6 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-background-modal text-secondary-text">{icon}</span>
      <p className="mt-4 font-semibold text-body-lg text-ink">{title}</p>
      <p className="mt-1 max-w-sm text-body text-secondary-text">{body}</p>
      {action}
    </div>
  );
}

function RequestCard({ r, index }: { r: ProductRequestRow; index: number }) {
  const hasCampaign = Boolean(r.campaign);
  const s = requestStatus(r.status, hasCampaign);
  const steps = requestSteps(r.status, hasCampaign);
  const open = hasCampaign && r.status !== "closed";
  const kept = r.expires_at ? day(r.expires_at) : null;
  const host = linkHost(r.link);
  const facts = [
    `Requested ${day(r.created_at)}`,
    r.quantity && r.quantity > 1 ? `Qty ${r.quantity}` : null,
    r.willing_price ? `Up to ${cedis(r.willing_price)}` : null,
  ].filter(Boolean) as string[];

  return (
    <li className="eka-rise rounded-card border border-border-card bg-surface" style={{ ["--i" as string]: Math.min(index, 8) }}>
      <div className="flex gap-3.5 p-4">
        {r.photo_url ? (
          <Thumb src={r.photo_url} className="size-16 border border-border-card" />
        ) : (
          <span className="grid size-16 shrink-0 place-items-center rounded-box border border-border-card bg-background-modal text-muted">
            <PackageSearch className="size-6" aria-hidden />
          </span>
        )}
        <div className="min-w-0 flex-1">
          {/* Phones: the status sits above the name so the name gets the full width. */}
          <div className="flex flex-col-reverse items-start gap-1.5 sm:flex-row sm:justify-between sm:gap-3">
            <p className="line-clamp-3 break-words font-bold text-body-lg text-ink leading-snug sm:line-clamp-2">{r.product_text}</p>
            <span className={cn("shrink-0 rounded-full px-2.5 py-1 font-semibold text-caption", s.tone)}>{s.label}</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {facts.map((f) => (
              <span key={f} className="rounded-full bg-background-modal px-2.5 py-0.5 text-caption text-secondary-text">{f}</span>
            ))}
            {host && r.link ? (
              <a href={r.link} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 rounded-full bg-background-modal px-2.5 py-0.5 text-caption text-accent hover:underline">
                {host} <ExternalLink className="size-3" aria-hidden />
              </a>
            ) : null}
          </div>
        </div>
      </div>

      <div className="border-border-card border-t px-4 py-3.5">
        <Tracker steps={steps} />
        {open && r.campaign ? (
          <div className="mt-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-body text-secondary-text">
              Group buy <span className="font-mono text-ink">#{r.campaign.code}</span>
              {r.campaign.unit_price_ghs ? <> · <span className="font-semibold text-ink">{cedis(r.campaign.unit_price_ghs)}</span> per unit</> : null}
              {r.campaign.opened_at ? <> · opened {day(r.campaign.opened_at)}</> : null}
            </p>
            <Link href={`/campaigns/${r.campaign.id}?join=1`} className={cn(primaryBtn, "h-11 px-5 text-body sm:h-10")}>Join the group buy</Link>
          </div>
        ) : (
          <div className="mt-3 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <p className="text-body text-secondary-text">{requestHint(r.status, hasCampaign, r.status === "closed" ? null : kept)}</p>
            {typeof r.people_asking === "number" && r.status !== "closed" ? (
              <span className="inline-flex shrink-0 items-center gap-1.5 text-caption text-muted">
                <Users className="size-3.5" aria-hidden />
                {r.people_asking} {r.people_asking === 1 ? "person" : "people"} asking
              </span>
            ) : null}
          </div>
        )}
      </div>
    </li>
  );
}

const DOT: Record<StepState, string> = {
  done: "border-signal-good bg-signal-good text-white",
  current: "border-accent bg-accent/10 text-accent",
  stalled: "border-callout-warn-border bg-callout-warn text-callout-warn-fg",
  waiting: "border-border bg-surface text-muted",
  off: "border-border bg-background-modal text-muted",
};

/** Requested → Sourcing → Group buy open. */
function Tracker({ steps }: { steps: StepState[] }) {
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Request progress">
      {REQUEST_STEPS.map((label, i) => {
        const state = steps[i] ?? "waiting";
        return (
          <li key={label} className="flex min-w-0 flex-col gap-1.5" aria-current={state === "current" ? "step" : undefined}>
            <div className="flex items-center gap-1.5">
              <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border font-semibold text-[0.65rem]", DOT[state])}>
                {state === "done" ? <Check className="size-3" strokeWidth={3} aria-hidden /> : i + 1}
              </span>
              {i < REQUEST_STEPS.length - 1 ? (
                <span className={cn("h-0.5 flex-1 rounded-full", state === "done" && steps[i + 1] !== "off" ? "bg-signal-good" : "bg-border")} />
              ) : null}
            </div>
            <span className={cn("truncate text-caption", state === "current" || state === "stalled" ? "font-semibold text-ink" : state === "done" ? "text-secondary-text" : "text-muted")}>
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
