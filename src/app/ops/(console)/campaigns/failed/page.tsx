import { canMoveMoney } from "@/features/auth/permissions";
import { FailedCampaignQueue } from "@/features/ops-campaigns/components/failed-campaign-queue";
import { listFailedCandidates } from "@/features/ops-campaigns/failed";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "Failed campaign queue" };
export const dynamic = "force-dynamic";

/** Failed campaign queue (wireframe 21). Confirming moves money - Owner/Finance. */
export default async function FailedQueuePage() {
  const me = await guardArea("campaigns");
  const rows = await listFailedCandidates();
  return <FailedCampaignQueue rows={rows} canMoney={canMoveMoney(me)} />;
}
