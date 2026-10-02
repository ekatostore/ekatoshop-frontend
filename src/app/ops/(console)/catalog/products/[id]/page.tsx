import { notFound } from "next/navigation";

import { can } from "@/features/auth/permissions";
import { ProductEditor } from "@/features/catalog/components/product-editor";
import { historyRow } from "@/features/catalog/history";
import { getCatalogLookups, getProduct } from "@/features/catalog/queries";
import { listCampaigns } from "@/features/ops-campaigns/queries";
import { guardArea } from "@/features/ops/guard";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const product = await getProduct((await params).id).catch(() => null);
  return { title: product ? product.title : "Product" };
}

/** Product editor (wireframe 28). */
export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await guardArea("campaigns");
  const { id } = await params;
  const [product, lookups, campaigns] = await Promise.all([
    getProduct(id),
    getCatalogLookups(),
    listCampaigns({ product: id, ordering: "-created_at" }).catch(() => null),
  ]);
  if (!product) notFound();
  return (
    <div className="mx-auto w-full max-w-4xl">
      <ProductEditor
        product={product}
        categories={lookups.categories}
        // Removed suppliers aren't offered - except this product's own, so it still shows.
        suppliers={lookups.suppliers.filter((s) => s.is_active !== false || s.id === product?.default_supplier)}
        history={(campaigns?.results ?? []).map(historyRow)}
        canEdit={can(me, "campaigns", "edit")}
      />
    </div>
  );
}
