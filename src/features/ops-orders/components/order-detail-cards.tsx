import { differenceInSeconds, parseISO } from "date-fns";
import Link from "next/link";
import type { ReactNode } from "react";

import { LinkArrow } from "@/components/ui/link-arrow";
import { Avatar } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import type { CustomerDetail } from "@/features/crm/types";
import { SegmentedBar } from "@/features/ops-campaigns/components/segmented-bar";
import { closesLabel, isLiveish, progressTone, shortCode } from "@/features/ops-campaigns/metrics";
import type { CampaignAdmin } from "@/features/ops-campaigns/types";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format/date";
import { formatPesewasWhole, formatWhole, toPesewas } from "@/lib/format/money";
import { formatNational } from "@/lib/format/phone";

import {
  addressLines,
  deliveryPlace,
  escrowStateLabel,
  eventLabel,
  paymentMethodLabel,
  paymentReference,
  primaryPayment,
} from "../format";
import type { AdminOrder } from "../types";

/** White card with a bold title - the order detail panels. */
function Panel({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-card border border-border-card bg-surface p-5", className)}>
      <h2 className="mb-3 font-bold text-title-lg text-ink">{title}</h2>
      {children}
    </section>
  );
}

const HEAD = "type-table-head border-border-hairline border-b py-2 text-left";

/** PRODUCT · QTY · UNIT · TOTAL, the delivery line and what's held for it. */
export function LineItemsCard({
  order,
  campaign,
  tierName,
}: {
  order: AdminOrder;
  campaign: CampaignAdmin | null;
  tierName: string | null;
}) {
  const unit = toPesewas(order.unit_price_locked);
  const lineTotal = unit * order.quantity;
  const title = order.product_title || campaign?.product_title || order.campaign_title || "Product";
  const sku = order.product_sku || campaign?.product_sku;
  const image = order.product_image || campaign?.images[0]?.url;
  const meta = [
    sku ? `SKU ${sku}` : null,
    order.campaign_code ? `campaign #${order.campaign_code}` : null,
    tierName ? `${tierName} locked` : order.tier_label ? `${order.tier_label} locked` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const place = deliveryPlace(order.ship_to_snapshot);
  const heldLabel =
    order.escrow_state === "held"
      ? "Held for this order"
      : order.escrow_state === "released"
        ? "Paid for this order"
        : order.escrow_state === "refunded"
          ? "Refunded for this order"
          : "Due for this order";

  return (
    <Panel title="Line items">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-body">
          <thead>
            <tr>
              <th className={cn(HEAD, "w-14")}>
                <span className="sr-only">Image</span>
              </th>
              <th className={HEAD}>Product</th>
              <th className={cn(HEAD, "w-16")}>Qty</th>
              <th className={cn(HEAD, "w-24")}>Unit</th>
              <th className={cn(HEAD, "w-24")}>Total</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-border-hairline border-b">
              <td className="py-3">
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt="" className="size-10 rounded-input-sm object-cover" />
                ) : (
                  <span className="block size-10 rounded-input-sm bg-hatch" aria-hidden />
                )}
              </td>
              <td className="py-3 pr-3">
                <p className="font-semibold text-ink">{title}</p>
                {meta ? <p className="font-mono text-caption text-secondary-text">{meta}</p> : null}
              </td>
              <td className="py-3 font-mono text-ink">{order.quantity}</td>
              <td className="py-3 font-mono text-ink">{formatWhole(order.unit_price_locked)}</td>
              <td className="py-3 font-mono text-ink">{formatPesewasWhole(lineTotal)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {toPesewas(order.delivery_fee) > 0 ? (
        <div className="flex items-center justify-between border-border-hairline border-b py-2.5 text-body">
          <span className="text-secondary-text">Delivery{place ? ` - ${place}` : ""}</span>
          <span className="font-mono text-ink">{formatWhole(order.delivery_fee)}</span>
        </div>
      ) : null}
      <div className="flex items-center justify-between pt-3">
        <span className="font-bold text-body-lg text-ink">{heldLabel}</span>
        <span className="font-bold font-mono text-heading text-ink">₵ {formatWhole(order.total_amount)}</span>
      </div>
    </Panel>
  );
}

/** WHEN · EVENT · ACTOR, oldest first. */
export function ActivityCard({ events }: { events: AdminOrder["events"] }) {
  const rows = [...events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  return (
    <Panel title="Activity">
      {rows.length === 0 ? (
        <p className="text-body text-secondary-text">Nothing has happened on this order yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-body">
            <thead>
              <tr>
                <th className={cn(HEAD, "w-32")}>When</th>
                <th className={HEAD}>Event</th>
                <th className={cn(HEAD, "w-28")}>Actor</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((event) => (
                <tr key={event.id} className="border-border-hairline border-b last:border-0">
                  <td className="whitespace-nowrap py-2.5 font-mono text-secondary-text">
                    {formatDateTime(event.created_at)}
                  </td>
                  <td className="py-2.5 pr-3 text-ink">{eventLabel(event.type, event.description)}</td>
                  <td className="py-2.5 text-secondary-text">
                    {event.actor ? event.actor_name || "Staff" : "System"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

export function BuyerCard({ order, customer }: { order: AdminOrder; customer: CustomerDetail | null }) {
  const name = customer?.full_name || order.customer_name || "Customer";
  const phone = customer?.phone || order.customer_phone || "";
  const lines = addressLines(order.ship_to_snapshot);
  return (
    <Panel title="Buyer">
      <div className="flex items-center gap-3">
        <Avatar name={name} src={customer?.avatar_url ?? order.customer_avatar_url} className="bg-primary text-primary-foreground" />
        <div className="min-w-0">
          <p className="truncate font-bold text-body-lg text-ink">{name}</p>
          <p className="truncate font-mono text-caption text-secondary-text">
            {[phone ? formatNational(phone) : null, customer ? `${customer.order_count} orders` : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>
      {lines.length > 0 ? (
        <address className="mt-3 text-body text-secondary-text not-italic">
          {lines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </address>
      ) : null}
      {order.customer ? (
        <Link
          href={`/ops/customers/${order.customer}`}
          className="mt-3 inline-block font-semibold text-body text-accent hover:underline"
        >
          Open customer profile<LinkArrow />
        </Link>
      ) : null}
    </Panel>
  );
}

export function CampaignContextCard({ campaign, now }: { campaign: CampaignAdmin; now: Date }) {
  const live = isLiveish(campaign.status);
  const closes = closesLabel(campaign.deadline, now, !live);
  const secondsLeft = differenceInSeconds(parseISO(campaign.deadline), now);
  return (
    <Panel title="Campaign context">
      <p className="mb-2 font-semibold text-body text-ink">
        {campaign.product_title || campaign.title} · #{shortCode(campaign.code)}
      </p>
      <SegmentedBar
        value={campaign.committed_units}
        max={campaign.moq_target}
        tone={progressTone(campaign)}
        label={`${campaign.committed_units} of ${campaign.moq_target} units committed`}
        className="h-3"
      />
      <div className="mt-2 flex items-center justify-between font-mono text-caption">
        <span className="text-secondary-text">
          {campaign.committed_units} / {campaign.moq_target}
        </span>
        <span className={cn(live && secondsLeft < 86_400 ? "text-signal-bad" : "text-secondary-text")}>
          {closes.label}
        </span>
      </div>
      <Link
        href={`/ops/campaigns/${campaign.id}`}
        className="mt-3 inline-block font-semibold text-body text-accent hover:underline"
      >
        Open campaign<LinkArrow />
      </Link>
    </Panel>
  );
}

export function PaymentCard({ order, canSeeLedger }: { order: AdminOrder; canSeeLedger: boolean }) {
  const payment = primaryPayment(order.payments);
  const reference = paymentReference(payment);
  const state = escrowStateLabel(order.escrow_state);
  const rows: { label: string; value: ReactNode; className?: string }[] = [
    { label: "Method", value: paymentMethodLabel(payment) },
    { label: "Reference", value: reference ?? "-", className: "font-mono" },
    { label: "State", value: state.label, className: cn("font-semibold", state.className) },
  ];
  return (
    <Panel title="Payment">
      <dl className="flex flex-col gap-2.5 text-body">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3">
            <dt className="text-secondary-text">{row.label}</dt>
            <dd className={cn("truncate text-right text-ink", row.className)}>{row.value}</dd>
          </div>
        ))}
      </dl>
      {canSeeLedger ? (
        <Link
          href={`/ops/ledger?tab=journal&search=${encodeURIComponent(order.code)}`}
          className={buttonVariants({ intent: "ghost", size: "desktop", block: true, className: "mt-4" })}
        >
          View in ledger
        </Link>
      ) : null}
    </Panel>
  );
}
