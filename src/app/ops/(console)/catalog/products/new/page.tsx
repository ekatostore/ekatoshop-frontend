import { ProductEditor } from "@/features/catalog/components/product-editor";
import { getCatalogLookups } from "@/features/catalog/queries";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "New product" };
export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  await guardArea("campaigns", "edit");
  const { categories, suppliers } = await getCatalogLookups();
  return (
    <div className="mx-auto w-full max-w-4xl">
      <ProductEditor product={null} categories={categories} suppliers={suppliers.filter((s) => s.is_active !== false)} history={[]} canEdit />
    </div>
  );
}
