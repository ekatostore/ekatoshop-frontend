import Link from "next/link";
import { notFound } from "next/navigation";

import { Card, CardBody, CardHeader, Pill } from "@/components/ui";
import { can } from "@/features/auth/permissions";
import { ThreadMiniList } from "@/features/ops-support/components/thread-mini-list";
import { threadsFor } from "@/features/ops-support/queries";
import { isLiveish, tierBands } from "@/features/ops-campaigns/metrics";
import type { CampaignAdmin } from "@/features/ops-campaigns/types";
import {
  ActivityCard,
  BuyerCard,
  CampaignContextCard,
  LineItemsCard,
  PaymentCard,
} from "@/features/ops-orders/components/order-detail-cards";
import { OrderHeaderActions } from "@/features/ops-orders/components/order-header-actions";
import { adminOrderPill, paymentMethodLabel, primaryPayment } from "@/features/ops-orders/format";
import { getAdminOrder, getOrderContext } from "@/features/ops-orders/queries";
import type { AdminOrder } from "@/features/ops-orders/types";
import { OpsPageBar, PageBarTitle } from "@/features/ops/components/page-bar";
import { guardArea } from "@/features/ops/guard";
import { formatGhs } from "@/lib/format/money";
import { formatNational } from "@/lib/format/phone";
import { HandOver } from "@/features/ops-orders/components/hand-over";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const order = await getAdminOrder((await params).id).catch(() => null);
  return { title: order ? `Order ${order.code}` : "Order" };
}

/** "Tier 2" and how many units that tier still has, from the campaign's tier bands. */
function tierInfo(order: AdminOrder, campaign: CampaignAdmin | null) {
  const band = campaign ? tierBands(campaign.tiers).find((b) => b.tier.id === order.chosen_tier) : undefined;
  const index = band?.index ?? order.tier_sequence ?? null;
  const name = index ? `Tier ${index}` : order.tier_label || null;
  let capacity: { left: number; size: number } | null = null;
  if (band && band.to !== null && campaign) {
    const size = band.to - band.from + 1;
    const used = Math.min(size, Math.max(0, campaign.committed_units - (band.from - 1)));
    capacity = { left: size - used, size };
  }
  return { name, capacity };
}

/**
 * Admin order detail (wireframe 14). Line items and activity on the left;
 * buyer, campaign context and payment on the right; Message buyer · Edit
 * quantity · Cancel & refund in the top bar.
 * Data: GET orders/{id}/ · GET campaigns/{id}/ · GET engagement/customers/{id}/.
 */
export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await guardArea("orders_customers");
  const { id } = await params;
  const order = await getAdminOrder(id);
  if (!order) notFound();

  const [{ campaign, customer }, threads] = await Promise.all([getOrderContext(order), can(me, "messaging", "view") ? threadsFor({ order: order.id }) : Promise.resolve(null)]);
  const now = new Date();
  const pill = adminOrderPill(order);
  const tier = tierInfo(order, campaign);

  const moneyHeld = order.escrow_state === "held";
  const awaiting = order.status === "awaiting_moq";
  const campaignOpen = campaign ? isLiveish(campaign.status) : false;
  const changeQuantity = awaiting && moneyHeld && campaignOpen;
  const cancel = awaiting && moneyHeld && campaign?.status !== "target_met";
  const lockedReason = !awaiting
    ? "This order is already with the supplier."
    : !moneyHeld
      ? "Nothing has been paid on this order yet."
      : !campaignOpen
        ? "The campaign has closed."
        : undefined;
  const canEdit = can(me, "orders_customers", "edit");

  return (
    <div className="flex flex-col gap-4">
      <OpsPageBar
        compactSearch
        title={
          <PageBarTitle
            crumbs={
              <>
                <Link href="/ops/orders" className="hover:text-ink hover:underline">
                  Master orders
                </Link>
                <span className="mx-1">/</span>
                {order.code}
              </>
            }
            title={`Order ${order.code}`}
            badge={
              <span className="flex items-center gap-1.5">
                <Pill tone={pill.tone} className="rounded-input-sm px-1.5 font-semibold">
                  {pill.label}
                </Pill>
                {order.is_held ? (
                  <Pill tone="warn" className="rounded-input-sm px-1.5 font-semibold">
                    On hold
                  </Pill>
                ) : null}
              </span>
            }
          />
        }
        actions={
          <OrderHeaderActions
            order={{
              id: order.id,
              code: order.code,
              isHeld: Boolean(order.is_held),
              quantity: order.quantity,
              totalLabel: formatGhs(order.total_amount, { decimals: false }),
              campaignCode: order.campaign_code ?? "",
              customerId: order.customer,
              customerName: customer?.full_name || order.customer_name || "the buyer",
              customerPhone: order.customer_phone ? formatNational(order.customer_phone) : "",
              methodLabel: paymentMethodLabel(primaryPayment(order.payments)),
            }}
            quantity={{
              unitPrice: order.unit_price_locked,
              deliveryFee: order.delivery_fee,
              tierName: tier.name ?? "locked tier",
              tierCapacity: tier.capacity,
              perBuyerCap: campaign?.per_buyer_cap ?? null,
            }}
            can={{
              edit: canEdit,
              message: canEdit || can(me, "messaging", "create"),
              changeQuantity,
              cancel,
              recordPayment: order.escrow_state === "pending" && order.status !== "cancelled",
            }}
            lockedReason={lockedReason}
          />
        }
      />
      {order.ready_for_handover_at && order.status !== "delivered" ? <HandOver orderId={order.id} /> : null}

      {/* Status on phones, where the bar hides the badge */}
      <div className="flex gap-1.5 sm:hidden">
        <Pill tone={pill.tone} className="rounded-input-sm px-1.5 font-semibold">
          {pill.label}
        </Pill>
        {order.is_held ? <Pill tone="warn">On hold</Pill> : null}
      </div>

      {order.is_held && order.hold_reason ? (
        <p className="rounded-box border border-callout-warn-border bg-callout-warn px-3.5 py-2.5 text-body text-callout-warn-fg">
          On hold: {order.hold_reason}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_290px]">
        <div className="flex min-w-0 flex-col gap-4">
          <LineItemsCard order={order} campaign={campaign} tierName={tier.name} />
          <ActivityCard events={order.events} />
        </div>
        <div className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <BuyerCard order={order} customer={customer} />
          {campaign ? <CampaignContextCard campaign={campaign} now={now} /> : null}
          <PaymentCard order={order} canSeeLedger={can(me, "ledger_finance", "view")} />
          {threads ? (
            <Card>
              <CardHeader title="Support" />
              <CardBody>
                <ThreadMiniList rows={threads} empty="No conversations about this order." />
              </CardBody>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
