import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Card, CardBody, CardHeader } from "@/components/ui";
import { can } from "@/features/auth/permissions";
import { StaffChat } from "@/features/ops-support/components/staff-chat";
import { ThreadMiniList } from "@/features/ops-support/components/thread-mini-list";
import { TOPIC_LABEL } from "@/features/ops-support/inbox";
import { getStaffThread, threadsFor } from "@/features/ops-support/queries";
import { getRefund } from "@/features/ops-money/queries";
import { OpsPageBar, PageBarTitle } from "@/features/ops/components/page-bar";
import { guardArea } from "@/features/ops/guard";
import { formatNational } from "@/lib/format/phone";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const t = await getStaffThread((await params).id).catch(() => null);
  return { title: t ? t.row.subject : "Conversation" };
}

/** One conversation: the chat on the left, who / what it's about on the right. */
export default async function SupportThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await guardArea("messaging");
  const { id } = await params;
  const thread = await getStaffThread(id);
  if (!thread) notFound();
  const { row } = thread;

  const [refund, others] = await Promise.all([
    row.refundId && can(me, "orders_customers", "view") ? getRefund(row.refundId).catch(() => null) : Promise.resolve(null),
    row.customer.id ? threadsFor({ customer: row.customer.id }) : Promise.resolve([]),
  ]);
  const otherThreads = others.filter((t) => t.id !== row.id).slice(0, 5);
  const who = row.customer.name ?? (row.customer.phone ? formatNational(row.customer.phone) : "Customer");

  return (
    <div className="flex flex-col gap-4">
      <OpsPageBar
        title={
          <PageBarTitle
            title={row.subject}
            crumbs={
              <>
                <Link href="/ops/support" className="hover:text-ink">
                  Support
                </Link>{" "}
                / {who}
              </>
            }
          />
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <StaffChat
          threadId={row.id}
          subject={row.subject}
          initialStatus={row.status}
          initialMessages={thread.messages}
          assignee={row.assignee}
          meId={me.id}
          refund={row.refundId ? { id: row.refundId, code: row.refundCode ?? refund?.code ?? null, amount: refund?.amount ?? null } : null}
          canReply={can(me, "messaging", "create")}
          serverNow={new Date().toISOString()}
        />
        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader title="Customer" />
            <CardBody>
              <p className="font-semibold text-body-lg text-ink">{who}</p>
              {row.customer.phone ? (
                <a href={`tel:${row.customer.phone}`} className="font-mono text-body text-secondary-text hover:text-ink">
                  {formatNational(row.customer.phone)}
                </a>
              ) : null}
              {row.customer.id && can(me, "orders_customers", "view") ? (
                <Link href={`/ops/customers/${row.customer.id}`} className="mt-2 flex items-center gap-1 font-semibold text-accent text-body hover:underline">
                  Open profile <ExternalLink className="size-3.5" aria-hidden />
                </Link>
              ) : null}
              {row.topic && TOPIC_LABEL[row.topic] ? <p className="mt-3 text-caption text-secondary-text">Topic: {TOPIC_LABEL[row.topic]}</p> : null}
            </CardBody>
          </Card>
          {row.orderId ? (
            <Card>
              <CardHeader title="Order" />
              <CardBody>
                <Link href={`/ops/orders/${row.orderId}`} className="flex items-center gap-1 font-mono font-semibold text-accent text-body hover:underline">
                  {row.orderCode ?? "Open order"} <ExternalLink className="size-3.5" aria-hidden />
                </Link>
              </CardBody>
            </Card>
          ) : null}
          {row.refundId ? (
            <Card>
              <CardHeader title="Refund" />
              <CardBody>
                <Link href={`/ops/money/refunds/${row.refundId}`} className="flex items-center gap-1 font-mono font-semibold text-accent text-body hover:underline">
                  {row.refundCode ?? refund?.code ?? "Open refund"} <ExternalLink className="size-3.5" aria-hidden />
                </Link>
                {refund ? (
                  <p className="mt-1 text-body text-secondary-text">
                    ₵{Number(refund.amount).toLocaleString("en-GH")} · {refund.status}
                  </p>
                ) : null}
                <p className="mt-2 text-caption text-secondary-text">Choosing where the money goes (retry, manual number, store credit) happens on the refund, not here.</p>
              </CardBody>
            </Card>
          ) : null}
          {otherThreads.length ? (
            <Card>
              <CardHeader title="Their other conversations" />
              <CardBody>
                <ThreadMiniList rows={otherThreads} />
              </CardBody>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
