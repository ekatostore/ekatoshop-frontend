import { format, parseISO } from "date-fns";
import Link from "next/link";
import type { ReactNode } from "react";

import { LinkArrow } from "@/components/ui/link-arrow";
import { Avatar, MobileRow, MobileRows, Pill } from "@/components/ui";
import type { NotificationLog } from "@/features/messaging/types";
import { refundPill } from "@/features/ops-money/format";
import type { Refund } from "@/features/ops-money/types";
import { adminOrderPill, methodRefLabel } from "@/features/ops-orders/format";
import type { AdminOrder } from "@/features/ops-orders/types";
import { cn } from "@/lib/cn";
import { formatPesewasWhole, formatWhole } from "@/lib/format/money";
import { formatNational } from "@/lib/format/phone";

import type { Lifetime } from "../profile";
import type { CustomerAddress, CustomerDetail } from "../types";
import { CustomerSafety } from "./customer-safety";

const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";
const cedi = (p: number) => `₵ ${formatPesewasWhole(p)}`;
const day = (iso: string) => format(parseISO(iso), "d MMM");
const campaignLabel = (o: AdminOrder) =>
  [o.campaign_title, o.campaign_code ? `#${o.campaign_code.replace(/^CMP-/i, "")}` : null].filter(Boolean).join(" · ") || "-";

export function Card({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-card border border-border-card bg-surface p-4 sm:p-5", className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-bold text-title text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/* ─────────── Overview (wireframe 33) ─────────── */

export function LifetimeBoxes({ life }: { life: Lifetime }) {
  const boxes: [string, string][] = [
    ["Orders", String(life.orders)],
    ["Spent", cedi(life.spent)],
    ["Cancelled by buyer", String(life.cancelledByBuyer)],
    ["Refunded", cedi(life.refunded)],
  ];
  return (
    <Card title="Lifetime">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {boxes.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-1.5">
            <dt className="text-body text-secondary-text">{label}</dt>
            <dd className="rounded-input-sm border border-border px-3 py-2.5 font-mono text-body-lg text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export function OrderHistory({ orders, allHref }: { orders: AdminOrder[]; allHref: string }) {
  return (
    <Card
      title="Order history"
      action={
        <Link href={allHref} className="font-semibold text-accent text-body hover:underline">
          Open master orders<LinkArrow />
        </Link>
      }
    >
      {orders.length === 0 ? (
        <p className="text-body text-secondary-text">No orders yet.</p>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-box border border-border-card md:block">
            <table className="w-full min-w-[560px] border-collapse text-body">
              <thead className="border-border-hairline border-b bg-table-head">
                <tr>
                  <th className={`${HEAD} pl-3`}>Order</th>
                  <th className={HEAD}>Campaign</th>
                  <th className={HEAD}>Total</th>
                  <th className={HEAD}>Status</th>
                  <th className={HEAD}>Date</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const pill = adminOrderPill(o);
                  return (
                    <tr key={o.id} className="border-border-hairline border-b last:border-0 hover:bg-table-head">
                      <td className="px-3 py-2.5 font-mono font-semibold">
                        <Link href={`/ops/orders/${o.id}`} className="text-ink hover:underline">
                          {o.code}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-ink">{campaignLabel(o)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-ink">₵ {formatWhole(o.total_amount)}</td>
                      <td className="px-3 py-2.5">
                        <Pill tone={pill.tone} className="whitespace-nowrap rounded-input-sm px-1.5 font-semibold">
                          {pill.label}
                        </Pill>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-ink">{day(o.created_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <OrderRowsMobile orders={orders} />
        </>
      )}
    </Card>
  );
}

function OrderRowsMobile({ orders }: { orders: AdminOrder[] }) {
  return (
    <MobileRows className="-mx-1">
      {orders.map((o) => {
        const pill = adminOrderPill(o);
        return (
          <MobileRow
            key={o.id}
            href={`/ops/orders/${o.id}`}
            title={<span className="font-mono">{o.code}</span>}
            trailing={`₵ ${formatWhole(o.total_amount)}`}
            meta={`${campaignLabel(o)} · ${o.quantity} unit${o.quantity === 1 ? "" : "s"} · ${day(o.created_at)}`}
            status={
              <Pill tone={pill.tone} className="rounded-input-sm px-1.5 font-semibold">
                {pill.label}
              </Pill>
            }
          />
        );
      })}
    </MobileRows>
  );
}

export function ActivityList({ items }: { items: { at: string; text: string }[] }) {
  return (
    <Card title="Activity">
      <ul className="flex flex-col">
        {items.map((item, i) => (
          <li key={`${item.at}-${i}`} className="flex gap-2.5 border-border-hairline border-b py-2.5 text-body text-secondary-text last:border-0">
            <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-muted" />
            {item.text}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function AddressesCard({ addresses }: { addresses: CustomerAddress[] }) {
  return (
    <Card title="Delivery addresses">
      {addresses.length === 0 ? (
        <p className="text-body text-secondary-text">None saved yet.</p>
      ) : (
        <ul className="flex flex-col">
          {addresses.map((a, i) => (
            <li key={a.id ?? i} className="border-border-hairline border-b py-3 text-body first:pt-0 last:border-0 last:pb-0">
              <p className="text-ink">{a.line1}</p>
              {a.line2 || a.area || a.city ? <p className="text-ink">{[a.line2, a.area, a.city].filter(Boolean).join(", ")}</p> : null}
              <p className="text-secondary-text">
                {[a.is_default ? "Default" : null, a.delivery_fee ? `₵${formatWhole(a.delivery_fee)} delivery` : null, a.contact_phone ? `Contact ${formatNational(a.contact_phone)}` : null]
                  .filter(Boolean)
                  .join(" · ") || "-"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function PaymentCard({
  pay,
  payout,
  failed,
  ledgerHref,
  payoutAction,
}: {
  pay: { provider: string; number: string | null } | null;
  payout: { provider: string; number?: string | null } | null | undefined;
  failed: number;
  ledgerHref: string | null;
  payoutAction?: ReactNode;
}) {
  const rows: [string, ReactNode][] = [
    ["Pays with", pay ? [pay.provider, pay.number ? formatNational(pay.number) : null].filter(Boolean).join(" · ") : "-"],
    ["Refund payout", payout?.number ? formatNational(payout.number) : (payoutAction ?? "Not set")],
    ["Failed payments", String(failed)],
  ];
  return (
    <Card
      title="Payment & payout"
      action={
        ledgerHref ? (
          <Link href={ledgerHref} className="font-semibold text-accent text-body hover:underline">
            View ledger
          </Link>
        ) : undefined
      }
    >
      <dl className="text-body">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 border-border-hairline border-b py-2 last:border-0">
            <dt className="text-secondary-text">{label}</dt>
            <dd className="min-w-0 text-right font-mono font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/* ─────────── CRM layout (wireframe 32) ─────────── */


export function CustomerSidebar({
  customer,
  name,
  address,
  badges,
  life,
}: {
  customer: CustomerDetail;
  name: string;
  address: CustomerAddress | null;
  badges: { label: string; tone: "good" | "info" | "neutral" | "bad" }[];
  life: Lifetime;
}) {
  const rows: [string, string, string?][] = [
    ["Orders", String(life.orders)],
    ["Spend", cedi(life.spent)],
    ["Currently held", cedi(life.held), "text-signal-urgent"],
    ["Refunded", cedi(life.refunded)],
    ["Cancel rate", `${Math.round(life.cancelRate * 100)}%`],
  ];
  return (
    <div className="flex flex-col gap-4">
      <CustomerSafety id={customer.id} frozen={customer.payouts_frozen} needsReview={customer.payout_needs_review} />
      <section className="rounded-card border border-border-card bg-surface p-5">
        <div className="flex items-center gap-3 border-border-hairline border-b pb-4">
          <Avatar name={name} src={customer.avatar_url} size="lg" className="size-12 bg-primary font-bold text-body-lg text-primary-foreground" />
          <div className="min-w-0">
            <p className="truncate font-bold text-body-lg text-ink">{name}</p>
            <p className="font-mono text-caption text-secondary-text">since {format(parseISO(customer.created_at), "MMM yyyy")}</p>
          </div>
        </div>
        <dl className="flex flex-col gap-2 pt-4 text-body">
          <div className="flex justify-between gap-3">
            <dt className="text-secondary-text">Phone</dt>
            <dd className="font-mono text-ink">{formatNational(customer.phone)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-secondary-text">Email</dt>
            <dd className="min-w-0 truncate text-ink">{customer.email || "-"}</dd>
          </div>
          <div>
            <dt className="text-secondary-text">Address</dt>
            <dd className="whitespace-pre-line text-ink">{address ? [address.line1, [address.area, address.city].filter(Boolean).join(", ")].filter(Boolean).join("\n") : "-"}</dd>
          </div>
        </dl>
        {badges.length ? (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {badges.map((b) => (
              <Pill key={b.label} tone={b.tone} className="rounded-input-sm px-2 font-semibold">
                {b.label}
              </Pill>
            ))}
          </div>
        ) : null}
      </section>
      <section className="rounded-card border border-border-card bg-surface p-5">
        <h2 className="mb-2 font-bold text-title text-ink">Lifetime</h2>
        <dl className="flex flex-col gap-2 text-body">
          {rows.map(([label, value, tone]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-secondary-text">{label}</dt>
              <dd className={cn("font-bold font-mono text-ink", tone)}>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

function TableShell({ head, children, min = 640 }: { head: string[]; children: ReactNode; min?: number }) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full border-collapse text-body" style={{ minWidth: min }}>
        <thead className="border-border-hairline border-b bg-table-head">
          <tr>
            {head.map((h, i) => (
              <th key={h} className={cn(HEAD, i === 0 && "pl-5", i === head.length - 1 && "pr-5")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="px-5 py-8 text-center text-body text-secondary-text">{children}</p>;

export function OrdersTab({ orders }: { orders: AdminOrder[] }) {
  if (!orders.length) return <Empty>No orders yet.</Empty>;
  return (
    <>
      <TableShell head={["Order", "Campaign", "Qty", "Value", "Status", "Date"]}>
        {orders.map((o) => {
          const pill = adminOrderPill(o);
          return (
            <tr key={o.id} className="border-border-hairline border-b last:border-0 hover:bg-table-head">
              <td className="py-3 pr-3 pl-5 font-mono">
                <Link href={`/ops/orders/${o.id}`} className="text-secondary-text hover:text-accent hover:underline">
                  {o.code}
                </Link>
              </td>
              <td className="px-3 py-3 text-ink">{campaignLabel(o).replace(" · #", " #")}</td>
              <td className="px-3 py-3 font-mono text-ink">{o.quantity}</td>
              <td className="px-3 py-3 font-mono text-ink">{formatWhole(o.total_amount)}</td>
              <td className="px-3 py-3">
                <Pill tone={pill.tone} className="whitespace-nowrap rounded-input-sm px-1.5 font-semibold">
                  {pill.label}
                </Pill>
              </td>
              <td className="py-3 pr-5 pl-3 font-mono text-secondary-text">{day(o.created_at)}</td>
            </tr>
          );
        })}
      </TableShell>
      <div className="p-3 md:hidden">
        <OrderRowsMobile orders={orders} />
      </div>
    </>
  );
}

export function PaymentsTab({ orders }: { orders: AdminOrder[] }) {
  const rows = orders
    .flatMap((o) => o.payments.map((p) => ({ o, p })))
    .sort((a, b) => (b.p.paid_at ?? b.p.created_at).localeCompare(a.p.paid_at ?? a.p.created_at));
  if (!rows.length) return <Empty>No payments yet.</Empty>;
  const tone = (s: string) => (/success|paid|complete/i.test(s) ? "good" : /fail|declin|abandon/i.test(s) ? "bad" : "warn");
  return (
    <>
      <TableShell head={["Order", "Method / ref", "Amount", "Status", "Date"]}>
        {rows.map(({ o, p }) => (
          <tr key={p.id} className="border-border-hairline border-b last:border-0 hover:bg-table-head">
            <td className="py-3 pr-3 pl-5 font-mono">
              <Link href={`/ops/orders/${o.id}`} className="text-secondary-text hover:text-accent hover:underline">
                {o.code}
              </Link>
            </td>
            <td className="px-3 py-3 font-mono text-ink">{methodRefLabel(p)}</td>
            <td className="px-3 py-3 font-mono text-ink">{formatWhole(p.amount)}</td>
            <td className="px-3 py-3">
              <Pill tone={tone(String(p.status))} className="rounded-input-sm px-1.5 font-semibold capitalize">
                {String(p.status).replace(/_/g, " ")}
              </Pill>
            </td>
            <td className="py-3 pr-5 pl-3 font-mono text-secondary-text">{day(p.paid_at ?? p.created_at)}</td>
          </tr>
        ))}
      </TableShell>
      <MobileRows className="m-3 md:hidden">
        {rows.map(({ o, p }) => (
          <MobileRow key={p.id} href={`/ops/orders/${o.id}`} title={<span className="font-mono">{o.code}</span>} trailing={formatWhole(p.amount)} meta={`${methodRefLabel(p)} · ${String(p.status)} · ${day(p.paid_at ?? p.created_at)}`} />
        ))}
      </MobileRows>
    </>
  );
}

export function RefundsTab({ refunds }: { refunds: Refund[] }) {
  if (!refunds.length) return <Empty>No refunds.</Empty>;
  return (
    <>
      <TableShell head={["Refund", "Order", "Amount", "Status", "Date"]}>
        {refunds.map((r) => {
          const pill = refundPill(r);
          return (
            <tr key={r.id} className="border-border-hairline border-b last:border-0 hover:bg-table-head">
              <td className="py-3 pr-3 pl-5 font-mono">
                <Link href={`/ops/money/refunds/${r.id}`} className="text-secondary-text hover:text-accent hover:underline">
                  {r.code}
                </Link>
              </td>
              <td className="px-3 py-3 font-mono text-ink">{r.order_code}</td>
              <td className="px-3 py-3 font-mono text-ink">{formatWhole(r.amount)}</td>
              <td className="px-3 py-3">
                <Pill tone={pill.tone} className="rounded-input-sm px-1.5 font-semibold">
                  {pill.label}
                </Pill>
              </td>
              <td className="py-3 pr-5 pl-3 font-mono text-secondary-text">{day(r.completed_at ?? r.created_at)}</td>
            </tr>
          );
        })}
      </TableShell>
      <MobileRows className="m-3 md:hidden">
        {refunds.map((r) => (
          <MobileRow key={r.id} href={`/ops/money/refunds/${r.id}`} title={<span className="font-mono">{r.code}</span>} trailing={formatWhole(r.amount)} meta={`${r.order_code} · ${refundPill(r).label} · ${day(r.completed_at ?? r.created_at)}`} />
        ))}
      </MobileRows>
    </>
  );
}

export function MessagesTab({ messages }: { messages: NotificationLog[] | null }) {
  if (messages === null) return <Empty>The message log isn’t available to your role.</Empty>;
  if (!messages.length) return <Empty>Nothing sent to this customer yet.</Empty>;
  return (
    <>
      <TableShell head={["Sent", "Channel", "Message", "Status"]}>
        {messages.map((m) => (
          <tr key={m.id} className="border-border-hairline border-b last:border-0">
            <td className="py-3 pr-3 pl-5 font-mono text-secondary-text">{format(parseISO(m.sent_at ?? m.created_at), "d MMM HH:mm")}</td>
            <td className="px-3 py-3 text-ink uppercase">{m.channel}</td>
            <td className="px-3 py-3 text-ink">{m.subject || "-"}</td>
            <td className={cn("py-3 pr-5 pl-3 capitalize", m.status === "failed" ? "text-signal-bad" : m.status === "sent" ? "text-signal-good" : "text-secondary-text")}>{m.status ?? "-"}</td>
          </tr>
        ))}
      </TableShell>
      <MobileRows className="m-3 md:hidden">
        {messages.map((m) => (
          <MobileRow key={m.id} title={m.subject || m.channel.toUpperCase()} meta={`${m.channel.toUpperCase()} · ${m.status ?? "-"} · ${format(parseISO(m.sent_at ?? m.created_at), "d MMM HH:mm")}`} />
        ))}
      </MobileRows>
    </>
  );
}
