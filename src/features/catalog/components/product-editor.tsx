"use client";

import { Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Field, Input, Select } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { cldUrl } from "@/features/uploads/cloudinary";
import { ImageUploader } from "@/features/uploads/image-uploader";
import { cn } from "@/lib/cn";

import { addProductMedia, createProduct, deleteProductMedia, updateProduct } from "../actions";
import { rowsToSpecs, type SpecRow, specsToRows } from "../specs";
import type { Category, Product, Supplier } from "../types";

export interface CampaignHistoryRow {
  id: string;
  code: string;
  label: string;
  figure: string;
  tone: "ink" | "good" | "bad";
}

const money = (v: string | null | undefined) => (v ? String(Math.round(Number(v))) : "");

/**
 * Product editor (wireframe 28). One SKU, reused by every campaign: the
 * commercial fields, a spec sheet, shared media and the SKU's campaign
 * history. Works for new products too (media unlocks after the first save).
 */
export function ProductEditor({
  product,
  categories,
  suppliers,
  history,
  canEdit,
}: {
  product: Product | null;
  categories: Category[];
  suppliers: Supplier[];
  history: CampaignHistoryRow[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [title, setTitle] = useState(product?.title ?? "");
  const [sku, setSku] = useState(product?.sku_code ?? "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [deliverySize, setDeliverySize] = useState(product?.delivery_size ?? "");
  const [supplier, setSupplier] = useState(product?.default_supplier ?? "");
  const [landed, setLanded] = useState(money(product?.landed_cost_last));
  const [retail, setRetail] = useState(money(product?.local_retail_ref));
  const [warranty, setWarranty] = useState(product?.warranty_note ?? "");
  const [rows, setRows] = useState<SpecRow[]>(() => specsToRows(product?.specs));
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({});

  const err = (k: string) => fieldErrors[k]?.[0];
  const byParent = (parent: string | null) => categories.filter((c) => (c.parent ?? null) === parent);

  function save() {
    setError(null);
    setFieldErrors({});
    const missing: Record<string, string[]> = {};
    if (!title.trim()) missing.title = ["Give the product a name."];
    if (!sku.trim()) missing.sku_code = ["SKU is required."];
    if (!category) missing.category = ["Pick a category."];
    if (Object.keys(missing).length) {
      setFieldErrors(missing);
      return;
    }
    const input = {
      title: title.trim(),
      sku_code: sku.trim().toUpperCase(),
      category,
      delivery_size: deliverySize,
      default_supplier: supplier || null,
      landed_cost_last: landed ? Number(landed).toFixed(2) : null,
      local_retail_ref: retail ? Number(retail).toFixed(2) : null,
      warranty_note: warranty.trim(),
      specs: rowsToSpecs(rows),
    };
    startTransition(async () => {
      const res = product ? await updateProduct(product.id, input) : await createProduct(input);
      if (!res.ok) {
        setError(res.error.detail);
        setFieldErrors(res.error.fieldErrors ?? {});
        return;
      }
      toast.success(product ? "Product saved" : `${input.sku_code} added`);
      if (!product) router.push(`/ops/catalog/products/${res.data.id}`);
      router.refresh();
    });
  }

  function addMedia(url: string) {
    if (!product) return;
    startTransition(async () => {
      const res = await addProductMedia(product.id, url, "image", product.media.length);
      if (!res.ok) toast.error(res.error.detail);
      else router.refresh();
    });
  }

  function removeMedia(id: string) {
    startTransition(async () => {
      const res = await deleteProductMedia(id);
      if (!res.ok) toast.error(res.error.detail);
      else router.refresh();
    });
  }

  const card = "flex flex-col gap-3 rounded-card border border-border-card bg-surface p-4 sm:p-5";

  return (
    <section className="overflow-hidden rounded-card border border-border-card bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-border-hairline border-b px-4 py-4 sm:px-6">
        <div className="min-w-0 flex-1">
          <p className="text-caption text-secondary-text">
            <Link href="/ops/catalog" className="hover:text-ink hover:underline">
              Products
            </Link>{" "}
            / <span className="font-mono">{product?.sku_code ?? "new"}</span>
          </p>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            readOnly={!canEdit}
            aria-label="Product name"
            aria-invalid={Boolean(err("title"))}
            placeholder="Product name"
            className={cn(
              "-mx-1 w-full rounded-input-sm bg-transparent px-1 font-bold text-heading text-ink outline-none placeholder:text-muted focus:bg-table-head",
              err("title") && "ring-2 ring-danger/40",
            )}
          />
          {err("title") ? <p className="text-caption text-danger">{err("title")}</p> : null}
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          {product ? (
            <Link href={`/ops/campaigns/new?product=${product.id}`} className={buttonVariants({ intent: "ghost", size: "desktop", className: "flex-1 sm:flex-none" })}>
              Launch campaign
            </Link>
          ) : null}
          {canEdit ? (
            <Button size="desktop" loading={pending} onClick={save} className="flex-1 sm:flex-none">
              Save product
            </Button>
          ) : null}
        </div>
      </header>

      <div className="flex flex-col gap-4 bg-background-desktop p-3 sm:p-6">
        {error && Object.keys(fieldErrors).length === 0 ? <Callout tone="error">{error}</Callout> : null}

        <fieldset disabled={!canEdit} className={cn(card, "grid gap-3 sm:grid-cols-2 lg:grid-cols-3")}>
          <legend className="sr-only">Product details</legend>
          <Field quiet label="SKU" error={err("sku_code")}>
            {(f) => <Input {...f} value={sku} onChange={(e) => setSku(e.target.value)} className="font-mono uppercase" />}
          </Field>
          <Field quiet label="Category" error={err("category")}>
            {(f) => (
              <Select {...f} value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Choose…</option>
                {byParent(null).map((top) => [
                  <option key={top.id} value={top.id}>
                    {top.name}
                  </option>,
                  ...byParent(top.id).map((child) => (
                    <option key={child.id} value={child.id}>
                      {"\u00a0\u00a0↳ "}
                      {child.name}
                    </option>
                  )),
                ])}
              </Select>
            )}
          </Field>
          <Field quiet label="Delivery size" hint="Leave as the category's unless this product is unusually small or big.">
            {(f) => (
              <Select {...f} value={deliverySize} onChange={(e) => setDeliverySize(e.target.value)}>
                <option value="">Same as category</option>
                <option value="small">Small (phones, accessories)</option>
                <option value="medium">Medium (laptops, small appliances)</option>
                <option value="large">Large (fridges, sofas, big TVs)</option>
                <option value="xl">Extra large (tricycles, motorbikes): pickup only</option>
              </Select>
            )}
          </Field>
          <Field quiet label="Default supplier" error={err("default_supplier")}>
            {(f) => (
              <Select {...f} value={supplier} onChange={(e) => setSupplier(e.target.value)}>
                <option value="">None</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.company_name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field quiet label="Landed cost ₵" hint="Updated by each campaign's landed-cost calculation." error={err("landed_cost_last")}>
            {(f) => <Input {...f} inputMode="decimal" value={landed} onChange={(e) => setLanded(e.target.value.replace(/[^\d.]/g, ""))} className="font-mono" />}
          </Field>
          <Field quiet label="Local retail ref ₵" hint="What Ghanaian shops charge - the price to beat.">
            {(f) => <Input {...f} inputMode="decimal" value={retail} onChange={(e) => setRetail(e.target.value.replace(/[^\d.]/g, ""))} className="font-mono" />}
          </Field>
          <Field quiet label="Warranty" error={err("warranty_note")}>
            {(f) => <Input {...f} value={warranty} onChange={(e) => setWarranty(e.target.value)} placeholder="e.g. 12 months local" />}
          </Field>
        </fieldset>

        <section className={card}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold text-body-lg text-ink">Spec sheet</h2>
            {canEdit ? (
              <button type="button" onClick={() => setRows((r) => [...r, { key: Date.now(), label: "", value: "" }])} className="font-semibold text-accent text-body hover:underline">
                + Add row
              </button>
            ) : null}
          </div>
          {rows.length === 0 ? (
            <p className="text-body text-secondary-text">No specs yet - processor, size, wattage… whatever buyers compare on.</p>
          ) : (
            <div className="flex flex-col">
              <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_28px] gap-3 border-border-hairline border-b pb-1.5 sm:grid">
                <span className="type-table-head">Label</span>
                <span className="type-table-head">Value</span>
                <span />
              </div>
              {rows.map((row) => (
                <div key={row.key} className="grid grid-cols-[minmax(0,1fr)_28px] items-center gap-x-3 gap-y-1 border-border-hairline border-b py-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_28px]">
                  <input
                    aria-label="Spec label"
                    value={row.label}
                    readOnly={!canEdit}
                    onChange={(e) => setRows((rs) => rs.map((r) => (r.key === row.key ? { ...r, label: e.target.value } : r)))}
                    placeholder="Label"
                    className="rounded-input-sm bg-transparent px-1 py-1 text-body text-secondary-text outline-none focus:bg-table-head"
                  />
                  <input
                    aria-label={`${row.label || "Spec"} value`}
                    value={row.value}
                    readOnly={!canEdit}
                    onChange={(e) => setRows((rs) => rs.map((r) => (r.key === row.key ? { ...r, value: e.target.value } : r)))}
                    placeholder="Value"
                    className="col-start-1 rounded-input-sm bg-transparent px-1 py-1 text-body text-ink outline-none focus:bg-table-head sm:col-start-auto"
                  />
                  {canEdit ? (
                    <button type="button" aria-label={`Remove ${row.label || "row"}`} onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))} className="col-start-2 row-start-1 grid size-7 place-items-center rounded-full text-muted hover:bg-table-head hover:text-ink sm:col-start-auto sm:row-start-auto">
                      <X className="size-3.5" />
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className={card}>
          <h2 className="font-bold text-body-lg text-ink">Media (reused by every campaign for this SKU)</h2>
          {product ? (
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
              {product.media.map((m) => (
                <div key={m.id} className="group relative aspect-[4/3] overflow-hidden rounded-box bg-hatch">
                  {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary CDN URL */}
                  <img src={cldUrl(m.url, { w: 240, h: 180, fill: true })} alt="" loading="lazy" className="size-full object-cover" />
                  {canEdit ? (
                    <button type="button" onClick={() => removeMedia(m.id)} disabled={pending} aria-label="Remove image" className="absolute top-1 right-1 grid size-7 place-items-center rounded-full bg-nav/70 text-surface opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100">
                      <Trash2 className="size-3.5" />
                    </button>
                  ) : null}
                </div>
              ))}
              {canEdit ? <ImageUploader folder="products" variant="tile" label="+ Add" onUploaded={addMedia} disabled={pending} className="aspect-[4/3]" /> : null}
            </div>
          ) : (
            <p className="text-body text-secondary-text">Save the product first, then add images.</p>
          )}
        </section>

        {product ? (
          <section className={card}>
            <h2 className="font-bold text-body-lg text-ink">Campaign history for this SKU</h2>
            {history.length === 0 ? (
              <p className="text-body text-secondary-text">Never run. Launch the first campaign from here.</p>
            ) : (
              <ul className="flex flex-col">
                {history.map((h) => (
                  <li key={h.id} className="flex items-center justify-between gap-3 border-border-hairline border-b py-2 last:border-0">
                    <Link href={`/ops/campaigns/${h.id}`} className="text-body text-ink hover:underline">
                      #{h.code} · {h.label}
                    </Link>
                    <span className={cn("font-mono text-body", h.tone === "good" ? "text-signal-good" : h.tone === "bad" ? "text-signal-bad" : "text-ink")}>{h.figure}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
      </div>
    </section>
  );
}
