import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";

import { getPublicConfig } from "@/features/auth/public-info";
import { ContactCard } from "@/features/support/components/contact-card";
import { TicketList } from "@/features/support/components/ticket-list";
import { COMMON_QUESTIONS } from "@/features/support/help-content";
import { fetchTickets } from "@/features/support/server";
import { replyLine } from "@/features/support/support-view";
import { hasSession } from "@/lib/auth/session";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata({
  title: "How group buying works",
  description:
    "How Ekatostore group buys work: join and pay, the group fills, we import in bulk and clear customs, then deliver in Ghana. Full refund if the group doesn’t fill.",
  path: "/how-it-works",
});

const STEPS = [
  { title: "Join and pay in full", body: "You pay the tier price of the moment you join. That price is yours, locked - later tiers don’t change it." },
  { title: "The group fills, or it doesn’t", body: "Reach the target by the deadline and we place the order. Miss it and every buyer is refunded automatically." },
  { title: "One batch, tracked to your door", body: "Production, sea freight, Tema customs, Accra warehouse, delivery. Duty and clearing are already in your price." },
];

/** How group buying works (design: How it works, desktop; stacked on phones). */
export default async function HowItWorksPage() {
  const [config, signedIn] = await Promise.all([getPublicConfig(), hasSession("customer")]);
  const tickets = signedIn ? await fetchTickets() : [];
  const { support } = config;
  const line = [replyLine(support.replyWithinMinutes, support.hours), support.whatsapp ? "WhatsApp is fastest." : null].filter(Boolean).join(" ") || null;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-7">
      <div className="flex min-w-0 flex-col gap-5">
        <header className="eka-rise">
          <h1 className="font-bold text-display-lg lg:text-[1.75rem] text-ink leading-9 tracking-[-0.01em]">How group buying works here</h1>
          <p className="mt-2 max-w-[36rem] text-body-lg text-secondary-text leading-6">
            Importers get wholesale prices because they order in volume. We pool individual buyers until the volume exists, then place one order. Your money is held - not spent - until that happens.
          </p>
        </header>

        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="eka-rise rounded-card border border-border-card bg-surface p-5 transition-shadow duration-200 hover:shadow-md" style={{ "--i": i + 1 } as CSSProperties}>
              <span className="font-bold text-accent text-heading tabular-nums">{i + 1}</span>
              <h2 className="mt-2 font-bold text-body-lg text-ink">{s.title}</h2>
              <p className="mt-1 text-body text-secondary-text">{s.body}</p>
            </li>
          ))}
        </ol>

        <section aria-labelledby="refund-policy" className="eka-rise rounded-card border border-border-card bg-surface p-5 sm:p-6" style={{ "--i": 4 } as CSSProperties}>
          <h2 id="refund-policy" className="font-bold text-ink text-title-lg">
            Refund policy
          </h2>
          <p className="mt-2 text-body-lg text-secondary-text leading-6">
            Your payment is held, not spent, while a campaign is open. If the group target isn’t reached by the deadline the campaign is cancelled automatically and we refund you in full to your original payment method within {config.refundSlaDays} working days. Once the target is
            reached and the supplier order is placed, orders can’t be cancelled.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-card border border-callout-success-border bg-callout-success px-4 py-3.5 text-callout-success-fg">
              <p className="font-semibold text-body">Free cancellation</p>
              <p className="mt-0.5 text-caption">Any time before the target is met.</p>
            </div>
            <div className="rounded-card border border-callout-warn-border bg-callout-warn px-4 py-3.5 text-callout-warn-fg">
              <p className="font-semibold text-body">After the target is met</p>
              <p className="mt-0.5 text-caption">Goods are already ordered - no cancellation.</p>
            </div>
            <div className="rounded-card border border-border-card bg-surface px-4 py-3.5">
              <p className="font-semibold text-body text-ink">Damaged on arrival</p>
              <p className="mt-0.5 text-caption text-secondary-text">
                {config.damageReportHours ? `Report within ${config.damageReportHours} hours for replacement or refund.` : "Report it with photos for a replacement or refund."}
              </p>
            </div>
          </div>
          <Link href="/refund-policy" className="mt-4 inline-block font-semibold text-accent text-body hover:underline">
            Read the full refund policy
          </Link>
        </section>
      </div>

      <aside className="flex flex-col gap-4">
        <div className="eka-rise" style={{ "--i": 2 } as CSSProperties}>
          <ContactCard title="Talk to us" line={line} whatsapp={support.whatsapp} phone={support.phone} primary="whatsapp" />
        </div>
        <section aria-labelledby="common-q" className="eka-rise rounded-card border border-border-card bg-surface px-5 pt-5 pb-2" style={{ "--i": 3 } as CSSProperties}>
          <h2 id="common-q" className="font-bold text-ink text-title">
            Common questions
          </h2>
          <ul className="mt-2">
            {COMMON_QUESTIONS.map((q) => (
              <li key={q.id} className="border-border-hairline border-t first:border-t-0">
                <Link href={q.href} className="-mx-2 block rounded-box px-2 py-2.5 text-body text-ink transition-colors hover:bg-background-modal">
                  {q.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {tickets.length ? (
          <section aria-labelledby="my-tickets" className="eka-rise rounded-card border border-border-card bg-surface px-5 pt-5 pb-2" style={{ "--i": 4 } as CSSProperties}>
            <div className="flex items-center justify-between">
              <h2 id="my-tickets" className="font-bold text-ink text-title">
                My support tickets
              </h2>
              {tickets.length > 4 ? (
                <Link href="/support#conversations" className="font-semibold text-accent text-caption">
                  See all
                </Link>
              ) : null}
            </div>
            <div className="mt-1">
              <TicketList tickets={tickets} limit={4} />
            </div>
          </section>
        ) : null}
      </aside>
    </div>
  );
}
