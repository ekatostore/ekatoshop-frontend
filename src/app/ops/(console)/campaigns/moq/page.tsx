import { canMoveMoney } from "@/features/auth/permissions";
import { MoqActions } from "@/features/fulfilment/components/moq-actions";
import { listMoqCandidates } from "@/features/fulfilment/moq";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "MOQ actions" };
export const dynamic = "force-dynamic";

/**
 * MOQ actions (wireframe 16): campaigns that reached MOQ and still need a
 * purchase order. Anyone with campaigns:view sees the queue; confirming moves
 * money, so the button is Owner/Finance only (the API enforces it too).
 */
export default async function MoqActionsPage() {
  const me = await guardArea("campaigns");
  const rows = await listMoqCandidates();
  return <MoqActions rows={rows} canMoney={canMoveMoney(me)} />;
}
