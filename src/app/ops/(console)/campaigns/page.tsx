import { ChevronLeft, ChevronRight, Megaphone, Plus } from "lucide-react";
import Link from "next/link";

import { EmptyState, PageHeader } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { can } from "@/features/auth/permissions";
import { CampaignFilters } from "@/features/ops-campaigns/components/campaign-filters";
import { CampaignTable } from "@/features/ops-campaigns/components/campaign-table";
import { getCampaignFacets, listCampaigns } from "@/features/ops-campaigns/queries";
import type { CampaignListQuery, CampaignStatus } from "@/features/ops-campaigns/types";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "Campaigns" };
export const dynamic = "force-dynamic";

const STATUSES = new Set(["draft", "live", "closing", "target_met", "failed", "cancelled"]);

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function OpsCampaignsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await guardArea("campaigns");
  const sp = await searchParams;
  const status = first(sp.status);
  const category = first(sp.category);
  const supplier = first(sp.supplier);
  const search = first(sp.search);
  const pageParam = Number.parseInt(first(sp.page) ?? "1", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;

  const query: CampaignListQuery = {
    page,
    ...(search ? { search } : {}),
    ...(status && STATUSES.has(status) ? { status: status as CampaignStatus } : {}),
    ...(category ? { category } : {}),
    ...(supplier ? { supplier } : {}),
  };

  const [data, facets] = await Promise.all([listCampaigns(query), getCampaignFacets()]);
  const canEdit = can(me, "campaigns", "edit");

  const href = (p: number) => {
    const q = new URLSearchParams();
    if (search) q.set("search", search);
    if (status) q.set("status", status);
    if (category) q.set("category", category);
    if (supplier) q.set("supplier", supplier);
    q.set("page", String(p));
    return `/ops/campaigns?${q.toString()}`;
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Campaigns"
        actions={
          canEdit ? (
            <Link href="/ops/campaigns/new" className={buttonVariants({ size: "desktop" })}>
              <Plus className="size-4" /> New campaign
            </Link>
          ) : null
        }
      />
      <CampaignFilters facets={facets} />

      {data.results.length === 0 ? (
        <EmptyState icon={Megaphone} title="No campaigns match" description="Adjust the filters or create one." />
      ) : (
        <>
          <CampaignTable campaigns={data.results} />
          {page > 1 || data.next ? (
            <div className="flex items-center justify-between gap-3">
              {page > 1 ? (
                <Link href={href(page - 1)} className="inline-flex items-center gap-1 text-body text-accent hover:underline">
                  <ChevronLeft className="size-4" /> Previous
                </Link>
              ) : (
                <span />
              )}
              {data.next ? (
                <Link href={href(page + 1)} className="inline-flex items-center gap-1 text-body text-accent hover:underline">
                  Next <ChevronRight className="size-4" />
                </Link>
              ) : (
                <span />
              )}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
