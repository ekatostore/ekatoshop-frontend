import { listFxRates } from "@/features/catalog/queries";
import { ManualPoForm } from "@/features/fulfilment/components/manual-po-form";
import { listCampaigns } from "@/features/ops-campaigns/queries";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "New purchase order" };
export const dynamic = "force-dynamic";

/**
 * New purchase order (wireframe 18). Campaign options: live, closing and
 * target-met campaigns (for top-ups). FX needs settings_admin today, so the
 * cedi total is best-effort.
 */
export default async function NewPurchaseOrderPage() {
  await guardArea("shipments", "create");
  const [fx, campaigns] = await Promise.all([
    listFxRates({ page: 1 }).catch(() => null),
    listCampaigns({ status__in: ["live", "closing", "target_met"], ordering: "-created_at" }).catch(() => null),
  ]);
  const latest = [...(fx?.results ?? [])].sort((a, b) => b.date.localeCompare(a.date))[0];
  const rate = latest ? (latest.effective_rate ?? latest.cny_to_ghs) : null;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <ManualPoForm
        fxRate={rate}
        campaigns={(campaigns?.results ?? []).map((c) => ({
          id: c.id,
          supplier: c.supplier,
          label: `${c.product_title || c.title} · #${c.code.replace(/^CMP-/i, "")}`,
        }))}
      />
    </div>
  );
}
