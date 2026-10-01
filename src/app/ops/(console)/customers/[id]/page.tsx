import { format, parseISO } from "date-fns";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Avatar, LinkTabs, Pill } from "@/components/ui";
import { can } from "@/features/auth/permissions";
import { ContactCard } from "@/features/crm/components/contact-card";
import { CustomerHeaderActions } from "@/features/crm/components/customer-header-actions";
import {
  ActivityList,
  AddressesCard,
  Card,
  CustomerSidebar,
  LifetimeBoxes,
  MessagesTab,
  OrderHistory,
  OrdersTab,
  PaymentCard,
  PaymentsTab,
  RefundsTab,
} from "@/features/crm/components/customer-profile";
import { PayoutLinkButton } from "@/features/crm/components/payout-link-button";
import { StaffNotes } from "@/features/crm/components/staff-notes";
import { activity, addresses, badges, failedPayments, lifetime, payMethod } from "@/features/crm/profile";
import { listCustomerMessages, listCustomerOrders, listCustomerRefunds } from "@/features/crm/profile-queries";
import { getCustomer, listNotes } from "@/features/crm/queries";
import { guardArea } from "@/features/ops/guard";
import { ThreadMiniList } from "@/features/ops-support/components/thread-mini-list";
import { threadsFor } from "@/features/ops-support/queries";
import { formatNational } from "@/lib/format/phone";

export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const TABS = ["overview", "orders", "payments", "refunds", "support", "messages", "notes"] as const;
type Tab = (typeof TABS)[number];

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const c = await getCustomer((await params).id).catch(() => null);
  return { title: c ? c.full_name || formatNational(c.phone) : "Customer" };
}

/**
 * Customer profile. Overview is wireframe 33; the Orders / Payments /
 * Refunds / Messages / Notes tabs use the CRM layout of wireframe 32
 * (identity + lifetime on the left, the tab's table on the right).
 */
export default async function CustomerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await guardArea("orders_customers");
  const { id } = await params;
  const raw = first((await searchParams).tab);
  const tab: Tab = TABS.includes(raw as Tab) ? (raw as Tab) : "overview";

  const [customer, notes] = await Promise.all([getCustomer(id), listNotes(id).catch(() => [])]);
  if (!customer) notFound();
  const { rows: orders } = await listCustomerOrders(customer).catch(() => ({ rows: [], complete: false }));
  orders.sort((a, b) => b.created_at.localeCompare(a.created_at));
  const refunds = can(me, "refunds_payouts", "view") ? await listCustomerRefunds(orders).catch(() => []) : [];
  const messages = tab === "messages" ? await listCustomerMessages(customer.id).catch(() => null) : null;
  const support = tab === "support" && can(me, "messaging", "view") ? await threadsFor({ customer: customer.id }) : null;

  const name = customer.full_name || formatNational(customer.phone);
  const life = lifetime(customer, orders, refunds);
  const tags = badges(customer);
  const addrs = addresses(customer, orders);
  const canEdit = can(me, "orders_customers", "edit");
  const local = formatNational(customer.phone).replace(/\s/g, "");

  const tabs = [
    { value: "overview", label: "Overview" },
    { value: "orders", label: `Orders (${life.orders})` },
    { value: "payments", label: "Payments" },
    { value: "refunds", label: `Refunds (${refunds.length})`, tone: refunds.some((r) => r.status === "failed") ? ("bad" as const) : undefined },
    ...(can(me, "messaging", "view") ? [{ value: "support", label: "Support" }] : []),
    { value: "messages", label: "Messages" },
    { value: "notes", label: notes.length ? `Notes (${notes.length})` : "Notes" },
  ];

  let body;
  if (tab === "overview") {
    body = (
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="flex min-w-0 flex-col gap-4">
          <LifetimeBoxes life={life} />
          <OrderHistory orders={orders.slice(0, 5)} allHref={`/ops/orders?search=${encodeURIComponent(local)}`} />
          <ActivityList items={activity(customer, orders, refunds)} />
        </div>
        <div className="flex flex-col gap-4">
          <ContactCard customer={customer} canEdit={canEdit} />
          <AddressesCard addresses={addrs} />
          <PaymentCard
            pay={payMethod(customer, orders)}
            payout={customer.payout}
            failed={failedPayments(orders)}
            payoutAction={canEdit ? <PayoutLinkButton customerId={customer.id} label="Not set · send link" /> : undefined}
            ledgerHref={can(me, "ledger_finance", "view") ? `/ops/ledger?tab=entries&search=${encodeURIComponent(local)}` : null}
          />
          <Card title="Staff notes">
            <StaffNotes customerId={customer.id} notes={notes} canEdit={canEdit} limit={2} />
          </Card>
        </div>
      </div>
    );
  } else {
    body = (
      <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <CustomerSidebar customer={customer} name={name} address={addrs[0] ?? null} badges={tags} life={life} />
        <section className="min-w-0 overflow-hidden rounded-card border border-border-card bg-surface">
          {tab === "orders" ? <OrdersTab orders={orders} /> : null}
          {tab === "payments" ? <PaymentsTab orders={orders} /> : null}
          {tab === "refunds" ? <RefundsTab refunds={refunds} /> : null}
          {tab === "support" ? (
            <div className="rounded-card border border-border-card bg-surface px-4 py-2 sm:px-5">
              <ThreadMiniList rows={support ?? []} empty="No support conversations with this customer yet." />
            </div>
          ) : null}
          {tab === "messages" ? <MessagesTab messages={messages} /> : null}
          {tab === "notes" ? (
            <div className="p-4 sm:p-5">
              <StaffNotes customerId={customer.id} notes={notes} canEdit={canEdit} />
            </div>
          ) : null}
        </section>
      </div>
    );
  }

  return (
    <section className="overflow-hidden rounded-card border border-border-card bg-surface">
      <header className="flex flex-col gap-3 px-4 pt-4 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={name} src={customer.avatar_url} size="lg" className="hidden size-12 bg-primary font-bold text-body-lg text-primary-foreground sm:grid" />
            <div className="min-w-0">
              <p className="text-caption text-secondary-text">
                <Link href="/ops/customers" className="hover:text-ink hover:underline">
                  Customers
                </Link>{" "}
                / {name}
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="font-bold text-heading text-ink">{name}</h1>
                {tags.map((b) => (
                  <Pill key={b.label} tone={b.tone} className="rounded-input-sm px-2 font-semibold">
                    {b.label}
                  </Pill>
                ))}
              </div>
              <p className="break-all font-mono text-caption text-secondary-text">
                {[formatNational(customer.phone), customer.email, `joined ${format(parseISO(customer.created_at), "MMM yyyy")}`].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <CustomerHeaderActions
              customer={{ id: customer.id, phone: customer.phone, name, is_suspended: customer.is_suspended }}
              canEdit={canEdit}
              canOrder={can(me, "orders_customers", "create")}
            />
          </div>
        </div>
        <LinkTabs label="Customer sections" tabs={tabs} active={tab} hrefFor={(v) => (v === "overview" ? `/ops/customers/${id}` : `/ops/customers/${id}?tab=${v}`)} className="border-b-0" />
      </header>
      <div className="border-border-hairline border-t bg-background-desktop p-3 sm:p-6">{body}</div>
    </section>
  );
}
