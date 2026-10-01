import { notFound } from "next/navigation";

import { can, canMoveMoney } from "@/features/auth/permissions";
import { getSupplier } from "@/features/catalog/queries";
import { CampaignDetailView } from "@/features/ops-campaigns/components/campaign-detail-view";
import { getCampaign, getCampaignStats, hasFxRate } from "@/features/ops-campaigns/queries";
import { guardArea } from "@/features/ops/guard";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const campaign = await getCampaign((await params).id);
  return { title: campaign ? campaign.title : "Campaign" };
}

/**
 * Data: GET campaigns/{id}/ · GET campaigns/{id}/stats/ (campaigns:view) ·
 * GET catalog/suppliers/{id}/ · FX-rate presence check.
 */
export default async function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await guardArea("campaigns");
  const { id } = await params;
  const campaign = await getCampaign(id);
  if (!campaign) notFound();

  const [fxExists, stats, supplier] = await Promise.all([
    hasFxRate(),
    getCampaignStats(id).catch(() => null),
    campaign.supplier ? getSupplier(campaign.supplier).catch(() => null) : Promise.resolve(null),
  ]);

  const canApprove = can(me, "campaigns", "approve");
  return (
    <CampaignDetailView
      campaign={campaign}
      stats={stats}
      supplier={supplier}
      fxExists={fxExists}
      canEdit={can(me, "campaigns", "edit")}
      canApprove={canApprove}
      canNudge={canApprove || can(me, "messaging", "create")}
      canSeeOrders={can(me, "orders_customers", "view")}
      canMoney={canMoveMoney(me)}
    />
  );
}
