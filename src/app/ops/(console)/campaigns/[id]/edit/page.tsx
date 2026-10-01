import { notFound } from "next/navigation";

import { CampaignEditForm } from "@/features/ops-campaigns/components/campaign-edit-form";
import { getCampaign } from "@/features/ops-campaigns/queries";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "Edit campaign" };
export const dynamic = "force-dynamic";

export default async function EditCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  await guardArea("campaigns", "edit");
  const { id } = await params;
  const campaign = await getCampaign(id);
  if (!campaign) notFound();

  return <CampaignEditForm campaign={campaign} />;
}
