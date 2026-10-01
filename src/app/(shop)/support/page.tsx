import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getPublicConfig } from "@/features/auth/public-info";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { ContactCard } from "@/features/support/components/contact-card";
import { HelpHub } from "@/features/support/components/help-hub";
import { TicketList } from "@/features/support/components/ticket-list";
import { fetchTickets } from "@/features/support/server";
import { replyLine } from "@/features/support/support-view";
import { hasSession } from "@/lib/auth/session";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata({
  title: "Help and support",
  description:
    "Answers about group buys, payments, delivery and refunds - or chat with the Ekatostore team.",
  path: "/support",
});

/** Help & support (design). Public help; conversations for signed-in buyers. */
export default async function SupportPage({ searchParams }: { searchParams: Promise<{ order?: string | string[] }> }) {
  const order = (await searchParams).order;
  // Older "Contact support" links carry ?order= - that means "start a conversation about it".
  if (typeof order === "string" && order) redirect(`/support/new?order=${encodeURIComponent(order)}`);

  const [config, signedIn] = await Promise.all([getPublicConfig(), hasSession("customer")]);
  const tickets = signedIn ? await fetchTickets() : [];
  const { support } = config;
  const line = replyLine(support.replyWithinMinutes, support.hours)?.replace(/^Replies/, "We reply") ?? null;

  return (
    <div className="mx-auto max-w-5xl">
      <MobileBar title="Help & support" backHref="/account" />
      <h1 className="mb-5 hidden font-bold text-display-lg lg:text-[1.6rem] text-ink leading-8 lg:block">Help & support</h1>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-6">
        <HelpHub />
        <div className="flex flex-col gap-3 lg:gap-4">
          <ContactCard title="Still need a human?" line={line} whatsapp={support.whatsapp} phone={support.phone} primary="message" layout="row" />
          {tickets.length ? (
            <section id="conversations" aria-labelledby="conv-title" className="scroll-mt-24 rounded-card border border-border-card bg-surface px-4 pt-4 pb-1.5 sm:px-5">
              <h2 id="conv-title" className="font-bold text-title text-ink">
                Your conversations
              </h2>
              <div className="mt-1">
                <TicketList tickets={tickets} />
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
