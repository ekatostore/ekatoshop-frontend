import { can } from "@/features/auth/permissions";
import { getProduct, getSupplier, listFxRates } from "@/features/catalog/queries";
import {
  CampaignCreateForm,
  type ProductPreset,
  type RelaunchSource,
} from "@/features/ops-campaigns/components/campaign-create-form";
import { getDemandGroup } from "@/features/ops-requests/queries";
import { tierBands } from "@/features/ops-campaigns/metrics";
import { getCampaign } from "@/features/ops-campaigns/queries";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "Create campaign" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * /ops/campaigns/new. Title, breadcrumb and Save / Publish live in the top bar
 * (via OpsPageBar inside the form). The latest FX rate feeds the margin
 * preview and gates Publish - the backend refuses to publish without one.
 * `?relaunch=<id>` (from the failed-campaign queue) pre-fills from that
 * campaign and links the new one with `relaunch_of`. `?product=<id>` (from
 * the product editor's "Launch campaign") pre-fills product, category,
 * supplier and title.
 */
export default async function NewCampaignPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await guardArea("campaigns", "edit");
  const sp = await searchParams;
  const relaunchId = first(sp.relaunch);
  const productId = first(sp.product);
  const requestId = first(sp.request);
  const [fx, source, product] = await Promise.all([
    listFxRates({ page: 1 }).catch(() => null),
    relaunchId ? getCampaign(relaunchId).catch(() => null) : Promise.resolve(null),
    productId && !relaunchId ? getProduct(productId).catch(() => null) : Promise.resolve(null),
  ]);
  const supplier = product?.default_supplier ? await getSupplier(product.default_supplier).catch(() => null) : null;
  const preset: ProductPreset | null = product
    ? {
        id: product.id,
        label: `${product.title} · ${product.sku_code}`,
        title: product.title,
        category: product.category,
        categoryLabel: product.category_name,
        supplier: product.default_supplier,
        supplierLabel: supplier?.company_name,
      }
    : null;
  const latest = [...(fx?.results ?? [])].sort((a, b) => b.date.localeCompare(a.date))[0];
  const rate = latest ? (latest.effective_rate ?? latest.cny_to_ghs) : null;

  const relaunch: RelaunchSource | null = source
    ? {
        id: source.id,
        product: source.product,
        productLabel: [source.product_title, source.product_sku].filter(Boolean).join(" · ") || undefined,
        supplier: source.supplier,
        supplierLabel: source.supplier_name,
        category: source.category,
        categoryLabel: source.category_name,
        title: source.title,
        description: source.description,
        moq: source.moq_target,
        cap: source.per_buyer_cap,
        landedCny: source.landed_cost_cny,
        supplierUrl: source.supplier_product_url,
        tiers: tierBands(source.tiers).map((b) => ({ to: b.to, price: b.tier.unit_price_ghs })),
      }
    : null;

  const request = requestId && !relaunchId ? await getDemandGroup(requestId) : null;
  const fromRequest = request ? { id: request.id, product: request.product_text, people: request.people } : null;

  return <CampaignCreateForm canPublish={can(me, "campaigns", "approve")} fxRate={rate} relaunch={relaunch} preset={preset} fromRequest={fromRequest} />;
}
