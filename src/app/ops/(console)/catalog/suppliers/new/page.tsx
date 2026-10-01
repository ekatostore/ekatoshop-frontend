import { SupplierForm } from "@/features/catalog/components/supplier-form";
import { getCatalogLookups } from "@/features/catalog/queries";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "Add supplier" };
export const dynamic = "force-dynamic";

/** Add supplier (wireframe 31). */
export default async function NewSupplierPage() {
  await guardArea("campaigns", "edit");
  const { categories } = await getCatalogLookups();
  return (
    <div className="mx-auto w-full max-w-2xl">
      <SupplierForm categories={categories} />
    </div>
  );
}
