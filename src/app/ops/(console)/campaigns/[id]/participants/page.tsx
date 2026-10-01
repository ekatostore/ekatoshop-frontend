import { notFound } from "next/navigation";

import { can } from "@/features/auth/permissions";
import { ParticipantsView } from "@/features/ops-campaigns/components/participants-view";
import { getCampaign } from "@/features/ops-campaigns/queries";
import { listAdminOrders } from "@/features/ops-orders/queries";
import type { AdminOrderQuery } from "@/features/ops-orders/types";
import { guardArea } from "@/features/ops/guard";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const campaign = await getCampaign((await params).id).catch(() => null);
  return { title: campaign ? `Participants · ${campaign.title}` : "Participants" };
}

/**
 * Participants in one campaign (wireframe 12). Needs orders_customers (phones
 * and payments); the campaign itself needs campaigns:view.
 * Data: GET campaigns/{id}/ · GET orders/?campaign=.
 *
 * "Paid" maps to escrow_state=held today. "Confirming" / "Payment failed",
 * name/phone search and the tier filter go out as payment_status / search /
 * chosen_tier, which the API doesn't support yet (see the gap list).
 */
export default async function ParticipantsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await guardArea("orders_customers");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const campaign = await getCampaign(id);
  if (!campaign) notFound();

  const pageParam = Number.parseInt(first(sp.page) ?? "1", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
  const payment = first(sp.payment);
  const search = first(sp.search)?.trim();
  const tier = first(sp.tier);

  const query: AdminOrderQuery = {
    campaign: id,
    page,
    ...(search ? { search } : {}),
    ...(tier ? { chosen_tier: tier } : {}),
    ...(payment === "paid" ? { escrow_state: "held" as const } : {}),
    ...(payment === "confirming" ? { payment_status: "confirming" as const } : {}),
    ...(payment === "failed" ? { payment_status: "failed" as const } : {}),
  };
  const data = await listAdminOrders(query);

  return (
    <ParticipantsView
      campaign={campaign}
      orders={data.results}
      total={data.count}
      page={page}
      pageSize={PAGE_SIZE}
      canMessage={can(me, "campaigns", "approve") || can(me, "messaging", "create")}
    />
  );
}
