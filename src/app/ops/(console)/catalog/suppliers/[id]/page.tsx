import { notFound } from "next/navigation";

import { SupplierForm } from "@/features/catalog/components/supplier-form";
import { getCatalogLookups, getSupplier } from "@/features/catalog/queries";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "Edit supplier" };
export const dynamic = "force-dynamic";

/** Edit supplier - same form as Add supplier. */
export default async function EditSupplierPage({ params }: { params: Promise<{ id: string }> }) {
  await guardArea("campaigns", "edit");
  const [supplier, { categories }] = await Promise.all([getSupplier((await params).id), getCatalogLookups()]);
  if (!supplier) notFound();
  return (
    <div className="mx-auto w-full max-w-2xl">
      <SupplierForm supplier={supplier} categories={categories} />
    </div>
  );
}
