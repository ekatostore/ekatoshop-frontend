import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { fetchReferrals } from "@/features/account/queries";
import { FeedList, ShareLinkButton } from "@/features/account/components/feed-list";
import { Thumb } from "@/features/account/components/ui";
import { FEED_FILTERS, filterFeed } from "@/features/account/feed";
import { fetchFeed, fetchSavedRows } from "@/features/account/server";
import { getPublicConfig } from "@/features/auth/public-info";
import { words } from "@/features/shop/campaign-math";
import { MarkAllRead } from "@/features/shop/components/mark-all-read";
import { getCustomerMe } from "@/features/shop/customer-session";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Updates" };

/** Updates (designs: notifications desktop + mobile). */
export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const me = await getCustomerMe();
  if (!me) redirect("/login?next=%2Fnotifications");
  const requested = (await searchParams).filter;
  const filter = FEED_FILTERS.some((f) => f.key === requested) ? (requested as string) : "all";
  const [feed, saved, referrals, config, h] = await Promise.all([fetchFeed(filter), fetchSavedRows(), fetchReferrals().catch(() => null), getPublicConfig(), headers()]);
  const serverNow = new Date().toISOString();
  const now = new Date(serverNow);
  const items = filterFeed(feed, filter);
  const anyUnread = items.some((i) => i.read_at === null);
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host") ?? "ekatostore.com"}`;
  const joined = referrals?.joined_count ?? referrals?.referrals.length ?? 0;
  const credit = referrals ? Number(referrals.credit_earned) : 0;

  const filters = (
    <nav aria-label="Filter updates" className="flex gap-4 overflow-x-auto">
      {FEED_FILTERS.map((f) => (
        <Link key={f.key} href={f.key === "all" ? "/notifications" : `/notifications?filter=${f.key}`} scroll={false} aria-current={filter === f.key ? "page" : undefined} className={cn("shrink-0 font-semibold text-body transition-colors", filter === f.key ? "text-ink" : "text-muted hover:text-ink")}>
          {f.label}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_370px]">
      <section aria-labelledby="updates" className="-mx-4 -mt-5 overflow-hidden bg-surface lg:mx-0 lg:mt-0 lg:rounded-card lg:border lg:border-border-card">
        <div className="flex flex-col gap-3 border-border-hairline border-b px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-3 lg:flex-row lg:items-center lg:justify-between lg:px-5 lg:py-4">
          <div className="flex items-center justify-between">
            <h1 id="updates" className="font-bold text-display lg:text-[1.4rem] lg:leading-[inherit] text-ink">Updates</h1>
            {anyUnread ? <span className="lg:hidden"><MarkAllRead /></span> : null}
          </div>
          <div className="flex items-center gap-5">
            {filters}
            {anyUnread ? <span className="hidden border-border-hairline border-l pl-5 lg:block"><MarkAllRead /></span> : null}
          </div>
        </div>
        {items.length ? (
          <FeedList items={items} serverNow={serverNow} />
        ) : (
          <p className="px-5 py-12 text-center text-body text-secondary-text">{filter === "all" ? "No updates yet. We’ll post here when your groups move." : "Nothing here yet."}</p>
        )}
      </section>

      <aside className="hidden flex-col gap-5 lg:flex">
        <section className="rounded-card border border-border-card bg-surface p-5">
          <h2 className="mb-3 font-bold text-body-lg text-ink">Saved campaigns · {saved.length}</h2>
          <ul className="flex flex-col">
            {saved.slice(0, 4).map((s, i) => {
              const c = s.card;
              const live = c && c.status !== "closed" && c.status !== "failed" && !c.closed_at && Date.parse(c.deadline) > now.getTime();
              return (
                <li key={s.id} className={cn("py-3", i > 0 && "border-border-hairline border-t")}>
                  <Link href={`/campaigns/${s.campaignId}${live ? "" : "#notify"}`} className="flex items-center gap-3">
                    <Thumb src={c?.image_url} className="size-12" />
                    <span className="min-w-0">
                      <span className="block truncate font-bold text-body text-ink">{s.title}</span>
                      <span className="block font-mono text-caption text-secondary-text">
                        {c && live ? [c.unit_price_ghs !== null ? `₵${c.unit_price_ghs.toLocaleString("en-GH")}` : null, `${c.committed_units}/${c.moq_target}`, `${words(Date.parse(c.deadline) - now.getTime())} left`].filter(Boolean).join(" · ") : "Closed - notify me on relaunch"}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
            {saved.length === 0 ? <li className="text-body text-secondary-text">Tap the heart on a campaign to keep an eye on it.</li> : null}
          </ul>
          {saved.length > 4 ? <Link href="/saved" className="mt-2 inline-block font-semibold text-accent text-body">See all</Link> : null}
          {referrals ? (
            <div className="mt-3 border-border-hairline border-t pt-4">
              <p className="font-bold text-body text-ink">Referral credit</p>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-body text-secondary-text">{joined} friend{joined === 1 ? "" : "s"} joined</span>
                <span className="font-bold font-mono text-heading text-signal-good">₵ {Math.round(credit).toLocaleString("en-GH")}</span>
              </div>
              {config.referralCreditGhs ? <p className="mt-1 text-caption text-muted">₵{config.referralCreditGhs} credit per successful referral, applied to your next group buy.</p> : null}
              <div className="mt-3">
                <ShareLinkButton url={`${origin}/?ref=${encodeURIComponent(referrals.referral_code || me.referral_code)}`} text="Join me on Ekatostore - we buy together at import prices, and your money is held until the group fills." />
              </div>
            </div>
          ) : null}
        </section>
      </aside>
    </div>
  );
}
