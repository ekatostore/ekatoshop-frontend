import { EmptyState, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { formatGhs } from "@/lib/format/money";

import type { AccountBalance } from "../types";

export function TrialBalance({ balances }: { balances: AccountBalance[] }) {
  if (!balances || balances.length === 0) {
    return <EmptyState title="No account balances" description="Balances appear once the ledger has activity." />;
  }
  return (
    <TableScroll className="rounded-card border border-border-card bg-surface">
      <Table>
        <THead>
          <Tr>
            <Th>Account</Th>
            <Th>Type</Th>
            <Th className="text-right">Debit</Th>
            <Th className="text-right">Credit</Th>
            <Th className="text-right">Balance</Th>
          </Tr>
        </THead>
        <TBody>
          {balances.map((account) => (
            <Tr key={account.code}>
              <Td>
                <span className="font-mono text-caption text-muted">{account.code}</span> {account.name}
              </Td>
              <Td className="capitalize text-secondary-text">{account.type}</Td>
              <Td className="text-right font-mono">{formatGhs(account.debit_total)}</Td>
              <Td className="text-right font-mono">{formatGhs(account.credit_total)}</Td>
              <Td className="text-right font-mono font-medium">{formatGhs(account.balance)}</Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </TableScroll>
  );
}
