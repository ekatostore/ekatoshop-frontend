import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { CSSProperties } from "react";

import { fetchAllOrders } from "@/features/account/server";
import { orderPill, type OrderX } from "@/features/orders/order-view";
import { Chip } from "@/features/shop/components/campaign-ui";
import { EmptyNote } from "@/features/shop/components/empty-note";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { hasSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const FLOWS = {
  tracking: { title: "Where is my delivery?", lead: "Pick the order to see where it is.", keep: (o: OrderX) => o.status === "ordered" || o.status === "in_transit" || o.status === "delivered", href: (o: OrderX) => (o.status === "ordered" ? `/orders/${o.id}` : `/orders/${o.id}/tracking`) },
  address: { title: "Change my delivery address", lead: "Pick the order to deliver somewhere else. You can change it until it leaves our warehouse.", keep: (o: OrderX) => o.status === "awaiting_moq" || o.status === "ordered" || o.status === "in_transit", href: (o: OrderX) => `/orders/${o.id}` },
  damaged: { title: "The item arrived damaged", lead: "Pick the order, then tell us what’s wrong.", keep: (o: OrderX) => o.status === "delivered", href: (o: OrderX) => `/support/new?topic=damaged&order=${o.id}` },
} as const;

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const f = FLOWS[(await searchParams).for as keyof typeof FLOWS];
  return { title: f?.title ?? "Help" };
}

/** Help flows that start with "which order?". */
export default async function PickOrderPage({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const key = (await searchParams).for as keyof typeof FLOWS;
  const flow = FLOWS[key];
  if (!flow) redirect("/support");
  if (!(await hasSession("customer"))) redirect(`/login?next=${encodeURIComponent(`/support/pick?for=${key}`)}`);
  const orders = (await fetchAllOrders()).filter(flow.keep);

  return (
    <div className="mx-auto max-w-2xl">
      <MobileBar title={flow.title} backHref="/support" />
      <h1 className="mb-1 hidden font-bold text-display-lg text-ink lg:block">{flow.title}</h1>
      <p className="mb-4 text-body-lg text-secondary-text">{flow.lead}</p>
      {orders.length ? (
        <ul className="overflow-hidden rounded-card border border-border-card bg-surface">
          {orders.map((o, i) => {
            const pill = orderPill(o);
            return (
              <li key={o.id} className="eka-rise border-border-hairline border-t first:border-t-0" style={{ "--i": Math.min(i, 8) } as CSSProperties}>
                <Link href={flow.href(o)} className="group flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-background-modal sm:px-5">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-body-lg text-ink">{o.campaign_title}</span>
                    <span className="mt-1 flex items-center gap-2">
                      <span className="font-mono text-caption text-secondary-text">{o.code}</span>
                      <Chip tone={pill.tone}>{pill.label}</Chip>
                    </span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyNote title="No orders for this yet" body="When you have one, it shows up here. Something else? Message us." action={{ href: "/support/new", label: "Message us" }} />
      )}
      {orders.length ? (
        <Link href="/support/new" className="mt-4 block text-center font-semibold text-accent text-body">
          It’s about something else
        </Link>
      ) : null}
    </div>
  );
}
