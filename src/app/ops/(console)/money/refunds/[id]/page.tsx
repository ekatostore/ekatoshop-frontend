import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Callout, Card, CardBody, CardHeader, DataList, type DataRow, PageHeader, Pill } from "@/components/ui";
import { can, canMoveMoney } from "@/features/auth/permissions";
import { ThreadMiniList } from "@/features/ops-support/components/thread-mini-list";
import { threadsFor } from "@/features/ops-support/queries";
import { refundStatusMeta } from "@/features/ops-money/format";
import { getRefund } from "@/features/ops-money/queries";
import { RefundActions } from "@/features/ops-money/components/refund-actions";
import { guardArea } from "@/features/ops/guard";
import { formatDateTime } from "@/lib/format/date";
import { formatGhs } from "@/lib/format/money";

export const dynamic = "force-dynamic";

export default async function RefundPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await guardArea("refunds_payouts");
  const { id } = await params;
  const refund = await getRefund(id);
  if (!refund) notFound();

  const meta = refundStatusMeta(refund.status);
  // Failed refunds open a conversation linked to the refund; show it here.
  const threads = can(me, "messaging", "view") ? await threadsFor({ refund: refund.id }) : [];
  const facts: DataRow[] = [
    { label: "Order", value: refund.order_code },
    { label: "Customer", value: refund.customer_name || "-" },
    { label: "Campaign", value: refund.campaign_title || "-" },
    { label: "Amount", value: formatGhs(refund.amount) },
    ...(refund.destination_method ? [{ label: "Destination", value: refund.destination_method }] : []),
    ...(typeof refund.attempts === "number" ? [{ label: "Attempts", value: refund.attempts }] : []),
    { label: "SLA due", value: formatDateTime(refund.sla_due_at) },
    { label: "Completed", value: refund.completed_at ? formatDateTime(refund.completed_at) : "-" },
    { label: "Created", value: formatDateTime(refund.created_at) },
  ];

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <Link href="/ops/money" className="inline-flex items-center gap-1 text-caption text-secondary-text hover:text-ink">
          <ChevronLeft className="size-3.5" /> Refunds
        </Link>
        <div className="flex items-center gap-2">
          <Pill tone={meta.tone}>{meta.label}</Pill>
          {refund.escalated ? <Pill tone="bad">Escalated</Pill> : null}
        </div>
        <PageHeader title={`Refund ${refund.code}`} />
      </div>

      {refund.failure_reason ? (
        <Callout tone="error" title="Last failure">{refund.failure_reason}</Callout>
      ) : null}

      {threads.length ? (
        <Card>
          <CardHeader
            title="Conversation"
            action={
              <Link href={`/ops/support/${threads[0]?.id}`} className="font-semibold text-accent text-body hover:underline">
                Open conversation
              </Link>
            }
          />
          <CardBody>
            <ThreadMiniList rows={threads} />
          </CardBody>
        </Card>
      ) : null}

      <Card>
        <CardHeader title="Actions" />
        <CardBody>
          <RefundActions refund={refund} canMoney={canMoveMoney(me)} />
          {refund.status !== "queued" && refund.status !== "failed" ? (
            <p className="text-body text-secondary-text">No actions available in this state.</p>
          ) : null}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Details" />
        <CardBody>
          <DataList rows={facts} />
        </CardBody>
      </Card>
    </div>
  );
}
