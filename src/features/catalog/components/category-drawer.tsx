"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Drawer, Field, Input, Select, Switch, Textarea } from "@/components/ui";
import { cldUrl } from "@/features/uploads/cloudinary";
import { ImageUploader } from "@/features/uploads/image-uploader";

import { deleteCategory, saveCategory } from "../actions";
import { dutyLabel } from "../format";
import type { Category, DutyClass } from "../types";

/** "ekatostore.com" (the live site's host), shown before a category's web address. */
const siteHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://ekatostore.com").host;
  } catch {
    return "ekatostore.com";
  }
})();

/**
 * Edit category (wireframe 28): name, parent, duty class, icon/cover,
 * visibility. Delete is blocked while products still use the category.
 */
export function CategoryDrawer({
  open,
  onClose,
  category,
  categories,
  duty,
  productCount,
  nextSortOrder,
}: {
  open: boolean;
  onClose: () => void;
  category: Category | null;
  categories: Category[];
  duty: DutyClass[];
  productCount: number;
  nextSortOrder: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(category?.name ?? "");
  const [parent, setParent] = useState(category?.parent ?? "");
  // "" = inherit (subcategories) / not chosen yet (top level).
  const [dutyClass, setDutyClass] = useState(category ? (category.duty_class ?? "") : "");
  const [deliverySize, setDeliverySize] = useState(category?.delivery_size || "medium");
  const [image, setImage] = useState(category?.image_url ?? null);
  const [visible, setVisible] = useState(category?.is_visible !== false);
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasChildren = category ? categories.some((c) => c.parent === category.id) : false;
  const parents = categories.filter((c) => !c.parent && c.id !== category?.id);
  const parentCat = parent ? categories.find((c) => c.id === parent) : undefined;
  const parentDuty = parentCat?.duty_class ? duty.find((d) => d.id === parentCat.duty_class) : undefined;

  function save() {
    setError(null);
    if (!name.trim()) {
      setError("Give the category a name.");
      return;
    }
    if (!parent && !dutyClass) {
      setError("Top-level categories need a duty class. Subcategories can inherit their parent's.");
      return;
    }
    if (slug.trim() && !SLUG.test(slug.trim())) {
      setError("Use lowercase letters, numbers and hyphens for the web address, e.g. laptops or phone-accessories.");
      return;
    }
    startTransition(async () => {
      const res = await saveCategory(
        {
          name: name.trim(),
          duty_class: dutyClass || null,
          delivery_size: deliverySize,
          parent: parent || null,
          sort_order: category?.sort_order ?? nextSortOrder,
          is_visible: visible,
          image_url: image,
          // Blank on a new category: the backend makes one from the name.
          ...(slug.trim() ? { slug: slug.trim() } : {}),
          description: description.trim(),
        },
        category?.id,
      );
      if (!res.ok) {
        setError(
          res.error.fieldErrors?.name?.[0] ??
            res.error.fieldErrors?.duty_class?.[0] ??
            res.error.fieldErrors?.slug?.[0] ??
            res.error.fieldErrors?.description?.[0] ??
            res.error.detail,
        );
        return;
      }
      toast.success(category ? "Category saved" : `${name.trim()} added`);
      onClose();
      router.refresh();
    });
  }

  function remove() {
    if (!category) return;
    startTransition(async () => {
      const res = await deleteCategory(category.id);
      if (!res.ok) {
        setError(res.error.detail);
        setConfirmDelete(false);
        return;
      }
      toast.success(`${category.name} deleted`);
      onClose();
      router.refresh();
    });
  }

  return (
    <Drawer
      open={open}
      onClose={pending ? () => undefined : onClose}
      title={category ? "Edit category" : "Add category"}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button intent="ghost" size="desktop" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button size="desktop" loading={pending} onClick={save}>
            Save
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <Callout tone="error">{error}</Callout> : null}
        <Field quiet label="Name">
          {(f) => <Input {...f} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field quiet label="Parent" hint={hasChildren ? "Has subcategories, so it stays top level." : undefined}>
          {(f) => (
            <Select {...f} value={parent} disabled={hasChildren} onChange={(e) => setParent(e.target.value)}>
              <option value="">None (top level)</option>
              {parents.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field quiet label="Delivery size" hint="Sets the delivery price for everything in this category (products can override).">
          {(f) => (
            <Select {...f} value={deliverySize} onChange={(e) => setDeliverySize(e.target.value)}>
                        <option value="small">Small (phones, accessories)</option>
                <option value="medium">Medium (laptops, small appliances)</option>
                <option value="large">Large (fridges, sofas, big TVs)</option>
                <option value="xl">Extra large (tricycles, motorbikes): pickup only</option>
            </Select>
          )}
        </Field>
        <Field
          quiet
          label="Duty class"
          hint={parent ? "Subcategories inherit the parent's class unless you pick one." : "Feeds landed-cost estimates on campaign creation."}
        >
          {(f) => (
            <Select {...f} value={dutyClass} onChange={(e) => setDutyClass(e.target.value)}>
              {parent ? (
                <option value="">
                  Inherit from {parentCat?.name ?? "parent"}
                  {parentDuty ? ` (${dutyLabel(parentDuty)})` : ""}
                </option>
              ) : (
                <option value="" disabled>
                  Choose…
                </option>
              )}
              {duty.length === 0 && category?.duty_class ? <option value={category.duty_class}>{category.duty_class_name ?? "Current"}</option> : null}
              {duty.map((d) => (
                <option key={d.id} value={d.id}>
                  {dutyLabel(d)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="font-medium text-label text-secondary-text">Icon / cover</span>
          {image ? (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary CDN URL */}
              <img src={cldUrl(image, { w: 160, h: 160, fill: true })} alt="" className="size-20 rounded-box object-cover" />
              <button type="button" onClick={() => setImage(null)} className="text-body text-danger hover:underline">
                Remove
              </button>
            </div>
          ) : (
            <ImageUploader folder="misc" variant="tile" label="Drop image" onUploaded={(url) => setImage(url)} className="h-24" />
          )}
        </div>
        <label className="flex items-center gap-3">
          <Switch checked={visible} onCheckedChange={setVisible} tone="success" label="Visible to customers" />
          <span className="text-body text-ink">Visible to customers</span>
        </label>

        <div className="flex flex-col gap-4 border-border-hairline border-t pt-4">
          <p className="font-semibold text-body text-ink">Category page</p>
          <Field
            quiet
            label="Web address"
            hint={
              category?.slug
                ? "Changing this breaks existing links and search rankings for the old address."
                : "Leave blank to make one from the name. It stays the same if you rename the category."
            }
          >
            {(f) => (
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="shrink-0 text-body text-secondary-text">{siteHost}/categories/</span>
                <Input
                  {...f}
                  value={slug}
                  placeholder={category ? undefined : "laptops"}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
                  className="min-w-0 font-mono"
                />
              </div>
            )}
          </Field>
          <Field
            quiet
            label="Intro"
            hint={`Shown at the top of the category page and in Google results. One or two sentences: what's here and why it's cheaper. ${description.length}/600`}
          >
            {(f) => (
              <Textarea
                {...f}
                value={description}
                maxLength={600}
                rows={3}
                placeholder="Laptops for work and school at import prices, with duty included and delivery across Ghana."
                onChange={(e) => setDescription(e.target.value)}
              />
            )}
          </Field>
        </div>

        {category ? (
          <div className="flex flex-col gap-1 pt-2">
            {confirmDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-body text-ink">Delete {category.name}?</span>
                <Button intent="critical" size="desktop" loading={pending} onClick={remove}>
                  Delete
                </Button>
                <Button intent="ghost" size="desktop" onClick={() => setConfirmDelete(false)}>
                  Keep
                </Button>
              </div>
            ) : (
              <button
                type="button"
                disabled={productCount > 0 || hasChildren}
                onClick={() => setConfirmDelete(true)}
                className="self-start font-semibold text-body text-danger hover:underline disabled:cursor-not-allowed disabled:opacity-60 disabled:no-underline"
              >
                Delete category
              </button>
            )}
            {productCount > 0 ? (
              <p className="text-caption text-secondary-text">
                {productCount} product{productCount === 1 ? "" : "s"} would need reassigning first.
              </p>
            ) : hasChildren ? (
              <p className="text-caption text-secondary-text">Move or delete its subcategories first.</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </Drawer>
  );
}

/** A web-address slug: lowercase words joined by single hyphens. */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
