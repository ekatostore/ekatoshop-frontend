import Link from "next/link";

import { EmptyState, Pill, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { Users } from "lucide-react";
import { formatGhs } from "@/lib/format/money";
import { formatNational } from "@/lib/format/phone";

import type { CustomerRow } from "../types";

export function CustomerTable({ customers }: { customers: CustomerRow[] }) {
  if (customers.length === 0) {
    return <EmptyState icon={Users} title="No customers match" description="Adjust the search or filter." />;
  }
  return (
    <TableScroll className="rounded-card border border-border-card bg-surface">
      <Table>
        <THead>
          <Tr>
            <Th>Customer</Th>
            <Th className="text-right">Orders</Th>
            <Th className="text-right">Lifetime</Th>
            <Th className="text-right">Held</Th>
            <Th>Status</Th>
          </Tr>
        </THead>
        <TBody>
          {customers.map((c) => (
            <Tr key={c.id}>
              <Td>
                <Link href={`/ops/customers/${c.id}`} className="font-medium text-accent hover:underline">
                  {c.full_name || "-"}
                </Link>
                <span className="block text-caption text-secondary-text">{formatNational(c.phone)}</span>
              </Td>
              <Td className="text-right tabular-nums">{c.order_count}</Td>
              <Td className="text-right font-mono">{formatGhs(c.lifetime_value)}</Td>
              <Td className="text-right font-mono">{formatGhs(c.held_funds)}</Td>
              <Td>{c.is_suspended ? <Pill tone="bad">Suspended</Pill> : <Pill tone="good">Active</Pill>}</Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </TableScroll>
  );
}
