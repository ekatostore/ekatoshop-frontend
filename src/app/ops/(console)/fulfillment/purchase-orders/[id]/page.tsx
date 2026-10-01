import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Card, CardBody, CardHeader, DataList, type DataRow, PageHeader, Pill, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { canMoveMoney, can } from "@/features/auth/permissions";
import { buttonVariants } from "@/components/ui/variants";
import { PoActions } from "@/features/fulfilment/components/po-actions";
import { poStageMeta } from "@/features/fulfilment/format";
import { getPurchaseOrder } from "@/features/fulfilment/queries";
import { guardArea } from "@/features/ops/guard";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatGhs } from "@/lib/format/money";

export const dynamic = "force-dynamic";

export default async function PurchaseOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await guardArea("shipments");
  const { id } = await params;
  const po = await getPurchaseOrder(id);
  if (!po) notFound();

  const meta = poStageMeta(po.stage);
  const facts: DataRow[] = [
    { label: "Supplier", value: po.supplier_name || "-" },
    ...(po.campaign_title ? [{ label: "Campaign", value: po.campaign_title }] : []),
    { label: "Units", value: po.units },
    { label: "Total (CNY)", value: po.total_cny ?? "-" },
    { label: "Total (GHS)", value: po.total_ghs ? formatGhs(po.total_ghs) : "-" },
    ...(po.deposit_pct ? [{ label: "Deposit", value: `${po.deposit_pct}%` }] : []),
    ...(po.payment_terms ? [{ label: "Payment terms", value: po.payment_terms }] : []),
    ...(po.incoterm ? [{ label: "Incoterm", value: po.incoterm }] : []),
    { label: "Required ship date", value: po.required_ship_date ? formatDate(po.required_ship_date) : "-" },
    { label: "ETA", value: po.eta ? formatDate(po.eta) : "-" },
    { label: "Issued", value: formatDateTime(po.issued_at) },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <Link href="/ops/fulfillment" className="inline-flex items-center gap-1 text-caption text-secondary-text hover:text-ink">
            <ChevronLeft className="size-3.5" /> Fulfilment
          </Link>
          <div className="flex items-center gap-2">
            <Pill tone={meta.tone}>{meta.label}</Pill>
          </div>
          <PageHeader title={`PO ${po.code}`} />
        </div>
        <Link
          href={`/ops/fulfillment/purchase-orders/${po.id}/document`}
          className={buttonVariants({ intent: "ghost", size: "desktop" })}
        >
          PO document
        </Link>
      </div>

      <Card>
        <CardHeader title="Actions" />
        <CardBody>
          <PoActions po={po} canMoney={canMoveMoney(me)} canEdit={can(me, "shipments", "edit")} />
        </CardBody>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Details" />
          <CardBody>
            <DataList rows={facts} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Supplier payments" />
          {po.payments.length === 0 ? (
            <CardBody>
              <p className="text-body text-secondary-text">No payments recorded yet.</p>
            </CardBody>
          ) : (
            <ul className="divide-y divide-border-hairline">
              {po.payments.map((payment) => (
                <li key={payment.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="font-medium text-body text-ink capitalize">{payment.kind}</p>
                    <p className="text-caption text-secondary-text">
                      {formatDateTime(payment.paid_at)}
                      {payment.bank_ref ? ` · ${payment.bank_ref}` : ""}
                    </p>
                  </div>
                  <span className="font-mono text-body text-ink">
                    {payment.amount} {payment.currency ?? "CNY"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="Line items" />
        <TableScroll>
          <Table>
            <THead>
              <Tr>
                <Th>Description</Th>
                <Th className="text-right">Qty</Th>
                <Th className="text-right">Unit (CNY)</Th>
                <Th className="text-right">Amount (CNY)</Th>
              </Tr>
            </THead>
            <TBody>
              {po.lines.map((line) => (
                <Tr key={line.id}>
                  <Td>
                    <span className="text-ink">{line.product_title || line.description || "-"}</span>
                    {line.product_sku ? <span className="block font-mono text-caption text-secondary-text">{line.product_sku}</span> : null}
                  </Td>
                  <Td className="text-right tabular-nums">{line.quantity}</Td>
                  <Td className="text-right font-mono">{line.unit_cost_cny}</Td>
                  <Td className="text-right font-mono">{line.amount_cny}</Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableScroll>
      </Card>
    </div>
  );
}
