import { Card, CardBody, CardHeader, EmptyState } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format/date";
import { formatGhs } from "@/lib/format/money";

import type { Wallet } from "../types";

/** Wallet balance + statement. Credits are refunds and referral earnings that
 *  can be spent at checkout via "use my wallet". */
export function WalletView({ wallet }: { wallet: Wallet }) {
  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardBody className="flex flex-col gap-1">
          <span className="text-label text-secondary-text">Available balance</span>
          <span className="font-semibold text-display-lg text-ink">{formatGhs(wallet.balance)}</span>
          <span className="text-caption text-secondary-text">
            Applied automatically when you choose &quot;use my wallet&quot; at checkout.
          </span>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Statement" />
        {wallet.transactions.length === 0 ? (
          <CardBody>
            <EmptyState title="No wallet activity yet" description="Refunds and referral credit show up here." />
          </CardBody>
        ) : (
          <ul className="divide-y divide-border-hairline">
            {wallet.transactions.map((txn, index) => {
              const credit = Number(txn.credit) > 0;
              const amount = credit ? txn.credit : txn.debit;
              return (
                <li
                  key={index}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-body text-ink">{txn.description}</p>
                    <p className="text-caption text-secondary-text">{formatDateTime(txn.posted_at)}</p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 font-medium text-body tabular-nums",
                      credit ? "text-pill-good-fg" : "text-ink",
                    )}
                  >
                    {credit ? "+" : "−"}
                    {formatGhs(amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
