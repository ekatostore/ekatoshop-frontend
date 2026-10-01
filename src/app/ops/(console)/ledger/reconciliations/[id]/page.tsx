import { notFound } from "next/navigation";

import { can } from "@/features/auth/permissions";
import { ReconciliationView } from "@/features/ops-ledger/components/reconciliation-view";
import { getReconciliation } from "@/features/ops-ledger/queries";
import { guardArea } from "@/features/ops/guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reconciliation" };

/** One reconciliation run (wireframe 24). Data: GET finance/reconciliations/{id}/. */
export default async function ReconciliationPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await guardArea("ledger_finance");
  const run = await getReconciliation((await params).id);
  if (!run) notFound();
  return <ReconciliationView run={run} canEdit={can(me, "ledger_finance", "create")} />;
}
