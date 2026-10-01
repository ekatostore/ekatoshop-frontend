import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { fetchRefunds } from "@/features/account/server";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { getCustomerMe } from "@/features/shop/customer-session";
import { DestinationForm } from "@/features/support/components/destination-form";
import { hasSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type RefundX = Awaited<ReturnType<typeof fetchRefunds>>[number] & {
  failure?: { message?: string | null } | null;
  next_action?: string | null;
  ticket?: { id: string } | null;
};

/** "Where should we send ₵5,400?" (design) - a failed refund's new destination, as a request to support (D8). */
export default async function RefundDestinationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await hasSession("customer"))) redirect(`/login?next=${encodeURIComponent(`/account/refunds/${id}/destination`)}`);
  const [refunds, me] = await Promise.all([fetchRefunds(), getCustomerMe()]);
  const refund = refunds.find((r) => r.id === id) as RefundX | undefined;
  if (!refund) notFound();
  const amount = `₵${Number(refund.amount).toLocaleString("en-GH")}`;
  const title = `Where should we send ${amount}?`;

  if (refund.status !== "failed") {
    return (
      <div className="mx-auto max-w-md">
        <MobileBar title="Refund" backHref="/account/refunds" />
        <div className="eka-rise rounded-card border border-border-card bg-surface p-6 text-center">
          <p className="font-bold text-heading text-ink">{refund.status === "completed" ? `${amount} has been refunded` : "This refund is on its way"}</p>
          <p className="mt-1 text-body-lg text-secondary-text">There’s nothing to fix here. We’ll text you if anything changes.</p>
          <Link href="/account/refunds" className="mt-5 inline-flex h-11 items-center rounded-btn border border-border px-4 font-bold text-body text-ink">
            Back to refunds
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <MobileBar title={title} backHref="/account/refunds" />
      <h1 className="mb-5 hidden font-bold text-display text-ink lg:block">{title}</h1>
      <div className="lg:rounded-card lg:border lg:border-border-card lg:bg-surface lg:p-6">
        <DestinationForm
          refund={{ id: refund.id, order: refund.order, orderCode: refund.order_code, amount: refund.amount, ticketId: refund.ticket?.id ?? null, canTakeCredit: Boolean(refund.can_take_store_credit) }}
          defaultName={me?.full_name ?? ""}
          failure={refund.failure?.message ?? null}
        />
      </div>
    </div>
  );
}
