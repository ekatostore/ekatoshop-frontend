import { format, parseISO } from "date-fns";
import Link from "next/link";

import { MobileRow, MobileRows, PagePanel } from "@/components/ui";
import { can } from "@/features/auth/permissions";
import { UploadStatementButton } from "@/features/ops-ledger/components/reconciliation-view";
import { listReconciliations } from "@/features/ops-ledger/queries";
import { reconProviderLabel } from "@/features/ops-ledger/types";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "Reconciliation" };
export const dynamic = "force-dynamic";

/** Reconciliation runs, newest first. Upload a statement to start one. */
export default async function ReconciliationsPage() {
  const me = await guardArea("ledger_finance");
  const runs = await listReconciliations();
  const canRun = can(me, "ledger_finance", "create");
  const HEAD = "type-table-head px-3 py-2.5 text-left";

  return (
    <PagePanel
      title="Reconciliation"
      description="Provider statements matched against the ledger"
      actions={canRun ? <UploadStatementButton /> : null}
    >
      {runs.length === 0 ? (
        <p className="rounded-card border border-border-card bg-surface px-5 py-8 text-center text-body text-secondary-text">
          No statements reconciled yet. Upload a MoMo, Telecel or Paystack statement to match it against the ledger.
        </p>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-card border border-border-card bg-surface md:block">
            <table className="w-full border-collapse text-body">
              <thead className="border-border-hairline border-b bg-table-head">
                <tr>
                  <th className={`${HEAD} pl-4`}>Statement</th>
                  <th className={HEAD}>Lines</th>
                  <th className={HEAD}>Matched</th>
                  <th className={HEAD}>Exceptions</th>
                  <th className={`${HEAD} pr-4`}>Run</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => {
                  const lines = run.statement_lines ?? 0;
                  const matched = run.matched ?? 0;
                  return (
                    <tr key={run.id} className="border-border-hairline border-b last:border-0 hover:bg-table-head">
                      <td className="py-3 pr-3 pl-4">
                        <Link href={`/ops/ledger/reconciliations/${run.id}`} className="font-semibold text-accent hover:underline">
                          {reconProviderLabel(run.provider)} · {format(parseISO(run.statement_date), "d MMM yyyy")}
                        </Link>
                      </td>
                      <td className="px-3 py-3 font-mono">{lines}</td>
                      <td className="px-3 py-3 font-mono text-signal-good">{matched}</td>
                      <td className="px-3 py-3 font-mono text-signal-warn">{Math.max(0, lines - matched)}</td>
                      <td className="py-3 pr-4 pl-3 font-mono text-secondary-text">{format(parseISO(run.created_at), "d MMM HH:mm")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <MobileRows>
            {runs.map((run) => (
              <MobileRow
                key={run.id}
                href={`/ops/ledger/reconciliations/${run.id}`}
                title={`${reconProviderLabel(run.provider)} · ${format(parseISO(run.statement_date), "d MMM yyyy")}`}
                trailing={`${run.matched ?? 0}/${run.statement_lines ?? 0}`}
                meta={`Run ${format(parseISO(run.created_at), "d MMM HH:mm")}`}
              />
            ))}
          </MobileRows>
        </>
      )}
    </PagePanel>
  );
}
