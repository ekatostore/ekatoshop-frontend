import { ShoppingCart } from "lucide-react";
import Link from "next/link";

import { EmptyState, Pill, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/format/date";
import { formatWhole } from "@/lib/format/money";

import { adminOrderPill, nextAction, type NextActionTone } from "../format";
import type { AdminOrder } from "../types";

const ACTION_TONE: Record<NextActionTone, string> = {
  ink: "text-ink",
  accent: "text-accent",
  danger: "text-danger",
};

/** "HP 250 G9 #2041" - product name when the API sends it, else the campaign title. */
export function campaignRef(order: Pick<AdminOrder, "product_title" | "campaign_title" | "campaign_code">): string {
  const name = order.product_title || order.campaign_title || "Campaign";
  return order.campaign_code ? `${name} #${order.campaign_code}` : name;
}

/**
 * Master orders table: ORDER · CUSTOMER · CAMPAIGN · QTY · VALUE · STATUS ·
 * NEXT ACTION · PLACED. Status pills carry the shipment/PO/refund position
 * when the API sends it; next action links straight to where it happens.
 */
export function OrderTable({ orders }: { orders: AdminOrder[] }) {
  if (orders.length === 0) {
    return (
      <div className="rounded-card border border-border-card bg-surface">
        <EmptyState icon={ShoppingCart} title="No orders match" description="Clear a filter or widen the date range." />
      </div>
    );
  }
  return (
    <TableScroll className="rounded-card border border-border-card bg-surface">
      <Table className="min-w-[900px]">
        <THead>
          <tr>
            <Th className="pl-4">Order</Th>
            <Th>Customer</Th>
            <Th>Campaign</Th>
            <Th>Qty</Th>
            <Th>Value</Th>
            <Th>Status</Th>
            <Th>Next action</Th>
            <Th className="pr-4">Placed</Th>
          </tr>
        </THead>
        <TBody>
          {orders.map((order) => {
            const pill = adminOrderPill(order);
            const next = nextAction(order);
            return (
              <Tr key={order.id}>
                <Td className="py-3 pl-4 font-mono">
                  <Link href={`/ops/orders/${order.id}`} className="text-accent hover:underline">
                    {order.code}
                  </Link>
                  {order.is_held ? (
                    <span className="ml-2 font-sans text-caption text-signal-urgent">on hold</span>
                  ) : null}
                </Td>
                <Td className="py-3 font-semibold">{order.customer_name || "-"}</Td>
                <Td className="py-3">{campaignRef(order)}</Td>
                <Td className="py-3 font-mono">{order.quantity}</Td>
                <Td className="py-3 font-mono">{formatWhole(order.total_amount)}</Td>
                <Td className="py-3">
                  <Pill tone={pill.tone} className="rounded-input-sm px-1.5 font-semibold">
                    {pill.label}
                  </Pill>
                </Td>
                <Td className="py-3">
                  {next ? (
                    <Link href={next.href} className={cn("font-medium text-body-sm hover:underline", ACTION_TONE[next.tone])}>
                      {next.label}
                    </Link>
                  ) : (
                    <span className="text-muted">-</span>
                  )}
                </Td>
                <Td className="whitespace-nowrap py-3 pr-4 font-mono text-secondary-text">
                  {formatShortDate(order.created_at)}
                </Td>
              </Tr>
            );
          })}
        </TBody>
      </Table>
    </TableScroll>
  );
}
