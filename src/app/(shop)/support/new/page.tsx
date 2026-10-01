import { redirect } from "next/navigation";

import { fetchAllOrders } from "@/features/account/server";
import { getPublicConfig } from "@/features/auth/public-info";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { ComposeForm } from "@/features/support/components/compose-form";
import { TOPICS, type TopicKey } from "@/features/support/help-content";
import { availability, replyLine } from "@/features/support/support-view";
import { hasSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Message support" };

/** Start a conversation, optionally about an order and a topic. */
export default async function NewConversationPage({ searchParams }: { searchParams: Promise<{ topic?: string; order?: string }> }) {
  const sp = await searchParams;
  if (!(await hasSession("customer"))) redirect(`/login?next=${encodeURIComponent(`/support/new${sp.order || sp.topic ? `?${new URLSearchParams(sp as Record<string, string>).toString()}` : ""}`)}`);
  const [orders, config] = await Promise.all([fetchAllOrders().catch(() => []), getPublicConfig()]);
  const topic: TopicKey = TOPICS.some((t) => t.key === sp.topic) ? (sp.topic as TopicKey) : sp.order ? "delivery" : "other";
  const hours = config.support.hours;
  const open = availability(hours, new Date());
  const reply = replyLine(config.support.replyWithinMinutes, hours);

  return (
    <div className="mx-auto max-w-xl">
      <MobileBar title="Message support" backHref="/support" />
      <h1 className="mb-1 hidden font-bold text-display-lg text-ink lg:block">Message support</h1>
      <p className="mb-5 flex items-center gap-2 text-body text-secondary-text">
        {open ? <span aria-hidden className={`size-2 rounded-full ${open.open ? "bg-signal-good" : "bg-muted"}`} /> : null}
        {[open?.label, reply].filter(Boolean).join(". ") || "We’ll reply here and by SMS."}
      </p>
      <div className="eka-rise rounded-card border border-border-card bg-surface p-4 sm:p-6">
        <ComposeForm
          orders={orders.slice(0, 40).map((o) => ({ id: o.id, code: o.code, title: o.campaign_title }))}
          defaultTopic={topic}
          defaultOrder={sp.order ?? null}
          note={config.damageReportHours ? `Damage must be reported within ${config.damageReportHours} hours of delivery. Clear photos of the item and the box help us replace or refund faster.` : "Clear photos of the item and the box help us replace or refund faster."}
        />
      </div>
    </div>
  );
}
