import { ArrowLeftRight } from "lucide-react";

import { EmptyState, Pill, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { formatDate } from "@/lib/format/date";
import { formatGhs } from "@/lib/format/money";

import { transferStatusMeta } from "../format";
import type { Transfer } from "../types";

export function TransferTable({ transfers }: { transfers: Transfer[] }) {
  if (transfers.length === 0) {
    return <EmptyState icon={ArrowLeftRight} title="No transfers" description="Refund payouts and owner sweeps appear here." />;
  }
  return (
    <TableScroll className="rounded-card border border-border-card bg-surface">
      <Table>
        <THead>
          <Tr>
            <Th>Reference</Th>
            <Th>Purpose</Th>
            <Th>To</Th>
            <Th className="text-right">Amount</Th>
            <Th>Status</Th>
            <Th className="text-right">Date</Th>
          </Tr>
        </THead>
        <TBody>
          {transfers.map((transfer) => {
            const meta = transferStatusMeta(transfer.status);
            return (
              <Tr key={transfer.id}>
                <Td className="font-mono text-caption">{transfer.reference}</Td>
                <Td>{transfer.purpose === "owner_sweep" ? "Owner sweep" : transfer.purpose === "split_refund" || transfer.split_refund ? "Refund · part" : "Refund"}</Td>
                <Td className="capitalize">{transfer.destination}</Td>
                <Td className="text-right font-mono">{formatGhs(transfer.amount)}</Td>
                <Td>
                  <Pill tone={meta.tone}>{meta.label}</Pill>
                </Td>
                <Td className="text-right whitespace-nowrap">{formatDate(transfer.created_at)}</Td>
              </Tr>
            );
          })}
        </TBody>
      </Table>
    </TableScroll>
  );
}
