"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { addDays, format } from "date-fns";
import { Info, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button, Callout, DatePicker, Switch } from "@/components/ui";
import { AuthFormError } from "@/features/auth/components/auth-form-error";
import { fieldError, type ActionError } from "@/features/auth/types";
import { OpsPageBar, PageBarTitle } from "@/features/ops/components/page-bar";
import { cldUrl } from "@/features/uploads/cloudinary";
import { ImageUploader } from "@/features/uploads/image-uploader";
import { shortCode } from "../metrics";
import { cn } from "@/lib/cn";
import { formatWhole, toPesewas } from "@/lib/format/money";

import { createCampaign, publishCampaign, type PublishResult } from "../actions";
import type { ResourceOption } from "../types";
import { CategoryQuickAdd } from "./category-quick-add";
import { LaunchNotificationsFields, useLaunchNotifications } from "./launch-notifications";
import { linkDemandCampaign } from "@/features/ops-requests/actions";
import { amountField, cleanAmount, isAmount } from "@/lib/format/amount-input";

import { FormSection as Section } from "./form-section";
import { CampaignLiveDialog, PublishConfirmDialog, type PublishSummary } from "./publish-dialogs";
import { ResourcePicker } from "./resource-picker";
import { SupplierQuickAdd } from "./supplier-quick-add";

/* ───────────── Schema ───────────── */

const positiveInt = (msg: string) =>
  z
    .string()
    .trim()
    .refine((v) => /^\d+$/.test(v) && Number.parseInt(v, 10) > 0, msg);

const schema = z
  .object({
    product: z.string().min(1, "Pick a catalog product"),
    category: z.string().min(1, "Pick a category"),
    title: z.string().trim().min(1, "Customers see this title - it can't be empty").max(200),
    description: z.string().optional(),
    moq: positiveInt("Enter the MOQ in units"),
    cap: z
      .string()
      .trim()
      .refine(
        (v) => v === "" || (/^\d+$/.test(v) && Number.parseInt(v, 10) > 0),
        "Whole units, or leave blank",
      ),
    tiers: z
      .array(
        z.object({
          to: z.string().trim(),
          price: z
            .string()
            .trim()
            .refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0, "Enter a price"),
        }),
      )
      .min(1, "Add at least one tier"),
    deadline: z.string().min(1, "Set when it closes"),
    keep_selling: z.boolean(),
    supplier: z.string().min(1, "Pick a supplier"),
    supplier_url: z
      .string()
      .trim()
      .max(500, "Keep it under 500 characters")
      .refine(
        (v) => v === "" || /^https?:\/\/\S+$/i.test(v),
        "Paste the full link, starting with https://",
      ),
    landed_cny: z
      .string()
      .trim()
      .refine((v) => v === "" || isAmount(cleanAmount(v)), "Numbers only, e.g. 24999 or 24,999.50"),
  })
  .superRefine((values, ctx) => {
    // Every tier but the last needs an upper bound above its start.
    let from = 1;
    values.tiers.forEach((tier, i) => {
      const last = i === values.tiers.length - 1;
      if (last) return;
      const to = Number.parseInt(tier.to, 10);
      if (!/^\d+$/.test(tier.to) || to < from) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", i, "to"],
          message: `Must be ${from} or more`,
        });
        from = from + 1;
      } else from = to + 1;
    });
    if (new Date(values.deadline).getTime() <= Date.now()) {
      ctx.addIssue({ code: "custom", path: ["deadline"], message: "Pick a time in the future" });
    }
  });

type Values = z.infer<typeof schema>;

function tierFroms(tiers: { to: string }[]): number[] {
  let next = 1;
  return tiers.map((t) => {
    const from = next;
    const to = Number.parseInt(t.to, 10);
    next = Number.isFinite(to) && to >= from ? to + 1 : from + 1;
    return from;
  });
}

/* ───────────── Layout atoms ───────────── */

function Label({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-caption text-secondary-text">
      {children}
    </label>
  );
}

function ErrorText({ children }: { children?: string }) {
  return children ? <p className="mt-1 text-caption text-danger">{children}</p> : null;
}

const inputCls = (invalid?: boolean) =>
  cn(
    "h-input-mobile w-full rounded-input border bg-surface px-3 text-input-mobile text-ink placeholder:text-muted lg:h-9 lg:text-body",
    "transition-[border-color,box-shadow] duration-150 focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/15 focus-visible:outline-none",
    invalid ? "border-callout-error-border" : "border-border",
  );

/* ───────────── Form ───────────── */

/**
 * Create campaign - one screen, as designed: product, MOQ & price tiers and
 * images on the left; deadline, supplier and launch notes on the right.
 * "Save draft" creates the campaign with its tiers and images in one call;
 * "Publish campaign" confirms (with launch reach), creates, publishes with the
 * chosen broadcast, and shows the live modal with the counts.
 *
 * API: POST campaigns/ (nested tiers[] + image_urls[], one transaction)
 *      → POST campaigns/{id}/publish/ { notify }
 * Reach: GET notifications/audiences/?category=
 */
/** A failed campaign to relaunch: pre-fills the form and sets `relaunch_of`. */
export interface RelaunchSource {
  id: string;
  product: string;
  productLabel?: string;
  supplier: string;
  supplierLabel?: string;
  category: string;
  categoryLabel?: string;
  title: string;
  description?: string;
  moq: number;
  cap: number | null;
  landedCny: string | null;
  supplierUrl?: string;
  tiers: { to: number | null; price: string }[];
}

/** A catalog product to launch a campaign for ("Launch campaign" on the product editor). */
export interface ProductPreset {
  id: string;
  label: string;
  title: string;
  category: string;
  categoryLabel?: string;
  supplier: string | null;
  supplierLabel?: string;
}

export function CampaignCreateForm({
  canPublish,
  fxRate,
  relaunch,
  preset,
  fromRequest,
}: {
  canPublish: boolean;
  /** Latest CNY→GHS rate (decimal string) for the margin preview; null if none exists. */
  fxRate: string | null;
  relaunch?: RelaunchSource | null;
  preset?: ProductPreset | null;
  /** Started from a buyers' request group: prefills the title, and publishing links the two. */
  fromRequest?: { id: string; product: string; people: number } | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<ActionError | null>(null);
  const [labels, setLabels] = useState<{
    product?: string;
    supplier?: string;
    category?: string;
    terms?: string;
  }>(
    relaunch
      ? { product: relaunch.productLabel, supplier: relaunch.supplierLabel, category: relaunch.categoryLabel }
      : preset
        ? { product: preset.label, supplier: preset.supplierLabel, category: preset.categoryLabel }
        : {},
  );
  const [images, setImages] = useState<string[]>([]);
  const [supplierModal, setSupplierModal] = useState(false);
  const [categoryModal, setCategoryModal] = useState(false);
  const [confirm, setConfirm] = useState<PublishSummary | null>(null);
  const [live, setLive] = useState<
    ({ id: string; code: string; title: string } & PublishResult) | null
  >(null);

  const defaultDeadline = format(addDays(new Date(), 14), "yyyy-MM-dd'T'23:59");
  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: relaunch
      ? {
          product: relaunch.product,
          category: relaunch.category,
          title: relaunch.title,
          description: relaunch.description ?? "",
          moq: String(relaunch.moq),
          cap: relaunch.cap ? String(relaunch.cap) : "",
          tiers: relaunch.tiers.length
            ? relaunch.tiers.map((t) => ({ to: t.to ? String(t.to) : "", price: t.price }))
            : [{ to: "", price: "" }],
          deadline: defaultDeadline,
          keep_selling: false,
          supplier: relaunch.supplier,
          supplier_url: relaunch.supplierUrl ?? "",
          landed_cny: relaunch.landedCny ?? "",
        }
      : {
          product: preset?.id ?? "",
          category: preset?.category ?? "",
          title: preset?.title ?? fromRequest?.product ?? "",
          description: "",
          moq: "",
          cap: "",
          tiers: [{ to: "", price: "" }],
          deadline: defaultDeadline,
          keep_selling: false,
          supplier: preset?.supplier ?? "",
          supplier_url: "",
          landed_cny: "",
        },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "tiers" });
  const watched = useWatch({ control, name: ["tiers", "moq", "landed_cny", "category"] });
  const [tiers, moq, landedCny, category] = watched;
  const launch = useLaunchNotifications(category || null, canPublish);
  const froms = tierFroms(tiers ?? []);

  /* Margin preview: tier covering the MOQ-th unit vs landed cost in GHS (display only). */
  const moqUnits = Number.parseInt(moq ?? "", 10);
  // cleanAmount: "24,999" would otherwise read as 24 here.
  const landedGhs = fxRate && landedCny ? (toPesewas(cleanAmount(landedCny)) * Number(fxRate)) / 100 : null;
  let preview: string | null = null;
  if (landedGhs && Number.isFinite(moqUnits) && moqUnits > 0 && tiers) {
    const idx = froms.reduce((found, from, i) => (moqUnits >= from ? i : found), 0);
    const price = Number(tiers[idx]?.price);
    if (price > 0) {
      const margin = ((price - landedGhs) / price) * 100;
      preview = `Landed cost at ${moqUnits} units is GHS ${formatWhole(landedGhs)} - Tier ${idx + 1} margin ${margin.toFixed(1)}%.`;
    }
  }

  async function persist(values: Values): Promise<{ id: string; code: string } | null> {
    setFormError(null);
    const starts = tierFroms(values.tiers);
    const created = await createCampaign({
      product: values.product,
      supplier: values.supplier,
      category: values.category,
      title: values.title.trim(),
      description: values.description?.trim() || undefined,
      moq_target: Number.parseInt(values.moq, 10),
      per_buyer_cap: values.cap ? Number.parseInt(values.cap, 10) : null,
      deadline: new Date(values.deadline).toISOString(),
      keep_selling_after_moq: values.keep_selling,
      landed_cost_cny: cleanAmount(values.landed_cny) || null,   // "24,999" -> "24999"
      supplier_product_url: values.supplier_url || undefined,
      relaunch_of: relaunch?.id ?? null,
      tiers: values.tiers.map((tier, i) => ({
        label: `Tier ${i + 1}`,
        sequence: i + 1,
        unit_price_ghs: tier.price,
        min_quantity: starts[i] ?? 1,
        max_quantity: i === values.tiers.length - 1 ? null : Number.parseInt(tier.to, 10),
      })),
      image_urls: images,
    });
    if (!created.ok) {
      setFormError(created.error);
      return null;
    }
    return { id: created.data.id, code: created.data.code };
  }

  const saveDraft = handleSubmit((values) =>
    startTransition(async () => {
      const saved = await persist(values);
      if (!saved) return;
      toast.success("Draft saved");
      router.push(`/ops/campaigns/${saved.id}`);
    }),
  );

  const askPublish = handleSubmit((values) => {
    const d = new Date(values.deadline);
    setConfirm({
      moqTarget: Number.parseInt(values.moq, 10),
      closes: format(d, "d MMM HH:mm"),
      tiers: values.tiers.map((t) => formatWhole(t.price)).join(" / "),
      extra: values.cap ? { label: "Max per buyer", value: `${values.cap} units` } : undefined,
      reach: launch.reach,
    });
  });

  function publish() {
    const values = getValues();
    startTransition(async () => {
      const saved = await persist(values);
      if (!saved) {
        setConfirm(null);
        return;
      }
      const res = await publishCampaign(saved.id, launch.notify);
      setConfirm(null);
      if (!res.ok) {
        toast.error(`Saved as a draft, but publishing failed: ${res.error.detail}`);
        router.push(`/ops/campaigns/${saved.id}`);
        return;
      }
      if (fromRequest) {
        // Live now: link the request group, which tells everyone who asked.
        const linked = await linkDemandCampaign(fromRequest.id, saved.id);
        if (!linked.ok) toast.error("Published, but linking the request failed - link it from the request page.");
      }
      setLive({
        id: saved.id,
        code: shortCode(saved.code),
        title: values.title.trim(),
        ...res.data,
      });
    });
  }

  const actions = (
    <>
      <Button
        intent="ghost"
        size="desktop"
        className="h-7.5"
        onClick={saveDraft}
        disabled={pending}
        loading={pending && !confirm}
      >
        Save draft
      </Button>
      {canPublish ? (
        <Button
          intent="success"
          size="desktop"
          className="h-7.5"
          onClick={askPublish}
          disabled={pending || !fxRate}
          title={
            fxRate ? undefined : "Add a CNY→GHS FX rate before publishing (Catalog → FX rates)."
          }
        >
          Publish campaign
        </Button>
      ) : null}
    </>
  );

  return (
    <>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void saveDraft();
        }}
        className="min-w-0"
      >
        <OpsPageBar
          compactSearch
          title={
            <PageBarTitle
              crumbs={
                <>
                  <Link href="/ops/campaigns" className="hover:text-ink hover:underline">
                    Campaigns
                  </Link>
                  <span className="mx-1">/</span>New
                </>
              }
              title="Create campaign"
            />
          }
          actions={<div className="hidden items-center gap-2 sm:flex">{actions}</div>}
        />

        <AuthFormError error={formError} />
        {fromRequest ? (
          <Callout tone="info" className="mb-3.5">
            Starting from a buyer request: “{fromRequest.product}” · {fromRequest.people} {fromRequest.people === 1 ? "person" : "people"} asking. Publishing links this campaign to the request and tells them it’s open. Saving a draft doesn’t.
          </Callout>
        ) : null}

        <div className="mt-0 grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_240px] xl:grid-cols-[minmax(0,1fr)_260px]">
          {/* ─────────── Left column ─────────── */}
          <div className="flex min-w-0 flex-col gap-3.5">
            <Section title="Product">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <div className="min-w-0">
                  <Label>Link to catalog product</Label>
                  <Controller
                    control={control}
                    name="product"
                    render={({ field }) => (
                      <ResourcePicker
                        endpoint="/api/v1/catalog/products/"
                        mapOption={(r) => ({
                          id: String(r.id),
                          label: [r.sku_code, r.title].filter(Boolean).join(" · "),
                          sublabel: String(r.category_name ?? ""),
                          meta: {
                            title: String(r.title ?? ""),
                            category: r.category ? String(r.category) : null,
                            category_name: r.category_name ? String(r.category_name) : null,
                          },
                        })}
                        value={field.value}
                        selectedLabel={labels.product}
                        onSelect={(o: ResourceOption | null) => {
                          field.onChange(o?.id ?? "");
                          setLabels((l) => ({ ...l, product: o?.label }));
                          // Prefill from the catalog without overwriting anything typed.
                          if (o?.meta?.category && !getValues("category")) {
                            setValue("category", String(o.meta.category), { shouldValidate: true });
                            setLabels((l) => ({
                              ...l,
                              category: String(o.meta?.category_name ?? ""),
                            }));
                          }
                          if (o?.meta?.title && !getValues("title"))
                            setValue("title", String(o.meta.title), { shouldValidate: true });
                        }}
                        placeholder="Search products or SKU"
                        invalid={Boolean(errors.product)}
                        createLabel="Create in Catalog"
                        createHref="/ops/catalog?tab=products"
                      />
                    )}
                  />
                  <ErrorText>{errors.product?.message}</ErrorText>
                </div>
                <div className="min-w-0">
                  <Label>Category</Label>
                  <Controller
                    control={control}
                    name="category"
                    render={({ field }) => (
                      <ResourcePicker
                        endpoint="/api/v1/catalog/categories/"
                        mapOption={(r) => ({ id: String(r.id), label: String(r.name ?? "") })}
                        value={field.value}
                        selectedLabel={labels.category}
                        onSelect={(o: ResourceOption | null) => {
                          field.onChange(o?.id ?? "");
                          setLabels((l) => ({ ...l, category: o?.label }));
                        }}
                        placeholder="Category"
                        invalid={Boolean(errors.category)}
                        createLabel="New category"
                        onCreate={() => setCategoryModal(true)}
                      />
                    )}
                  />
                  <ErrorText>{errors.category?.message}</ErrorText>
                </div>
              </div>

              <div className="mt-3">
                <Label htmlFor="c-title">Campaign title shown to customers</Label>
                <input
                  id="c-title"
                  {...register("title")}
                  className={inputCls(Boolean(errors.title))}
                  placeholder="e.g. HP 250 G9 · Core i5 · 8GB / 512GB SSD"
                />
                <ErrorText>{errors.title?.message ?? fieldError(formError, "title")}</ErrorText>
              </div>
              <div className="mt-3">
                <Label htmlFor="c-desc">Short description</Label>
                <textarea
                  id="c-desc"
                  rows={3}
                  {...register("description")}
                  className={cn(inputCls(), "h-auto min-h-19 resize-y py-2.5 lg:h-auto")}
                  placeholder="Where it ships from, what's in the box, warranty."
                />
              </div>
            </Section>

            <Section
              title="MOQ & price tiers"
              action={
                <button
                  type="button"
                  onClick={() => append({ to: "", price: "" })}
                  disabled={fields.length >= 6}
                  className="text-caption font-semibold text-accent hover:underline disabled:opacity-50"
                >
                  + Add tier
                </button>
              }
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <Label htmlFor="c-moq">MOQ target (units)</Label>
                  <input
                    id="c-moq"
                    inputMode="numeric"
                    {...register("moq")}
                    className={cn(inputCls(Boolean(errors.moq)), "font-mono")}
                    placeholder="100"
                  />
                  <ErrorText>{errors.moq?.message}</ErrorText>
                </div>
                <div>
                  <Label>Supplier MOQ terms</Label>
                  <div className="flex h-input-mobile items-center truncate rounded-input border border-border-hairline bg-table-head px-3 font-mono text-caption text-secondary-text lg:h-9">
                    {labels.terms || (labels.supplier ? "No terms on file" : "Pick a supplier")}
                  </div>
                </div>
                <div>
                  <Label htmlFor="c-cap">Max units per buyer</Label>
                  <input
                    id="c-cap"
                    inputMode="numeric"
                    {...register("cap")}
                    className={cn(inputCls(Boolean(errors.cap)), "font-mono")}
                    placeholder="No limit"
                  />
                  <ErrorText>{errors.cap?.message}</ErrorText>
                </div>
              </div>

              {/* Phones: one small card per tier (nothing to scroll sideways).
                  From sm: a header row + grid rows, laid out like a table. One set of
                  inputs either way - react-hook-form must see each field once. */}
              <div className="-mx-4 mt-4 border-t border-border-hairline sm:-mx-4.5">
                <div
                  aria-hidden
                  className="hidden border-b border-border-hairline px-4.5 py-2 type-table-head sm:grid sm:grid-cols-[4.5rem_5.5rem_7.5rem_minmax(0,1fr)_2rem] sm:gap-x-4"
                >
                  <span>Tier</span>
                  <span>From units</span>
                  <span>To units</span>
                  <span>Unit price (GHS)</span>
                  <span />
                </div>
                <ol aria-label="Price tiers">
                  {fields.map((field, i) => {
                    const last = i === fields.length - 1;
                    const err = errors.tiers?.[i];
                    return (
                      <li
                        key={field.id}
                        className="grid gap-3 border-b border-border-hairline px-4 py-3.5 text-body-sm sm:sm:grid-cols-[4.5rem_5.5rem_7.5rem_minmax(0,1fr)_2rem] sm:items-start sm:gap-x-4 sm:gap-y-0 sm:px-4.5 sm:py-2"
                      >
                        <div className="flex items-center justify-between gap-3 sm:contents">
                          <span className="font-semibold text-ink sm:pt-1.5">Tier {i + 1}</span>
                          <button
                            type="button"
                            onClick={() => remove(i)}
                            disabled={fields.length === 1}
                            aria-label={`Remove tier ${i + 1}`}
                            className="grid size-8 place-items-center rounded-input-sm text-muted transition-colors hover:bg-background-modal hover:text-danger disabled:opacity-30 sm:order-last sm:size-7 sm:justify-self-end"
                          >
                            <X className="size-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1.3fr)] gap-2.5 sm:contents">
                          <div className="flex min-w-0 flex-col gap-1">
                            <span className="text-caption text-secondary-text sm:hidden">From</span>
                            <span className="font-mono text-ink tabular-nums sm:pt-1.5">{froms[i]}</span>
                          </div>
                          <div className="flex min-w-0 flex-col gap-1">
                            <span className="text-caption text-secondary-text sm:hidden">To</span>
                            {last ? (
                              <span className="font-mono text-ink sm:pt-1.5">∞</span>
                            ) : (
                              <>
                                <input
                                  aria-label={`Tier ${i + 1} to units`}
                                  inputMode="numeric"
                                  {...register(`tiers.${i}.to`)}
                                  className={cn(inputCls(Boolean(err?.to)), "h-10 w-full min-w-0 font-mono sm:h-9 lg:h-8")}
                                />
                                <ErrorText>{err?.to?.message}</ErrorText>
                              </>
                            )}
                          </div>
                          <div className="flex min-w-0 flex-col gap-1">
                            <span className="text-caption text-secondary-text sm:hidden">Unit price (GHS)</span>
                            <input
                              aria-label={`Tier ${i + 1} unit price`}
                              inputMode="decimal"
                              {...amountField(register(`tiers.${i}.price`))}
                              className={cn(inputCls(Boolean(err?.price)), "h-10 w-full min-w-0 font-mono sm:h-9 sm:max-w-40 lg:h-8")}
                              placeholder="0"
                            />
                            <ErrorText>{err?.price?.message}</ErrorText>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>

              <p className="mt-3.5 flex items-start gap-2 rounded-input border border-callout-info-border bg-callout-info px-3 py-2.5 text-caption text-callout-info-fg">
                <Info className="mt-px size-3.5 shrink-0" aria-hidden />
                <span>
                  Buyers keep the tier price at the moment they pay.
                  {preview ? ` ${preview}` : " Add a landed cost and MOQ to preview your margin."}
                </span>
              </p>
            </Section>

            <Section title="Images">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {images.map((url, i) => (
                  <div
                    key={url}
                    className="group relative aspect-3/2 overflow-hidden rounded-box bg-hatch"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary CDN URL */}
                    <img
                      src={cldUrl(url, { w: 300, h: 200, fill: true })}
                      alt=""
                      className="size-full object-cover"
                    />
                    {i === 0 ? (
                      <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-chip bg-surface/90 px-2 text-[10.5px] text-secondary-text">
                        cover
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setImages((list) => list.filter((u) => u !== url))}
                      aria-label={`Remove image ${i + 1}`}
                      className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-nav/70 text-on-solid opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
                {images.length < 8 ? (
                  <ImageUploader
                    variant="tile"
                    folder="campaigns"
                    label="Drop images or browse"
                    onUploaded={(url) => setImages((list) => [...list, url])}
                  />
                ) : null}
              </div>
              {images.length === 0 ? (
                <p className="mt-2 text-caption text-secondary-text">
                  The first image is the cover.
                </p>
              ) : null}
            </Section>
          </div>

          {/* ─────────── Right column ─────────── */}
          <div className="grid min-w-0 content-start gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
            <Section title="Deadline">
              <Label htmlFor="c-deadline">Closes on</Label>
              <DatePicker id="c-deadline" mode="datetime" {...register("deadline")} invalid={Boolean(errors.deadline)} placeholder="Choose when it closes" />
              <ErrorText>{errors.deadline?.message ?? fieldError(formError, "deadline")}</ErrorText>
              <p className="mt-2 text-caption text-secondary-text">
                Default window is 14 days. Auto-cancel and refund if MOQ isn&apos;t met.
              </p>
              <Controller
                control={control}
                name="keep_selling"
                render={({ field }) => (
                  <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-body-sm text-ink">
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      label="Keep selling after MOQ"
                      tone="success"
                    />
                    Keep selling after MOQ
                  </label>
                )}
              />
            </Section>

            <Section title="Supplier">
              <Controller
                control={control}
                name="supplier"
                render={({ field }) => (
                  <ResourcePicker
                    endpoint="/api/v1/catalog/suppliers/"
                    mapOption={(r) => {
                      const lead =
                        r.lead_time_min != null && r.lead_time_max != null
                          ? `${r.lead_time_min}–${r.lead_time_max}d lead`
                          : null;
                      const min = r.min_order_qty ? `min ${r.min_order_qty}` : null;
                      return {
                        id: String(r.id),
                        label: String(r.company_name ?? ""),
                        sublabel:
                          [min, lead].filter(Boolean).join(" · ") || String(r.country ?? ""),
                        meta: { terms: [min, lead].filter(Boolean).join(" · ") },
                      };
                    }}
                    value={field.value}
                    selectedLabel={labels.supplier}
                    onSelect={(o: ResourceOption | null) => {
                      field.onChange(o?.id ?? "");
                      setLabels((l) => ({
                        ...l,
                        supplier: o?.label,
                        terms: o?.meta?.terms ? String(o.meta.terms) : "",
                      }));
                    }}
                    placeholder="Search suppliers"
                    invalid={Boolean(errors.supplier)}
                    createLabel="New supplier"
                    onCreate={() => setSupplierModal(true)}
                  />
                )}
              />
              <ErrorText>{errors.supplier?.message}</ErrorText>
              <div className="mt-3">
                <Label htmlFor="c-supplier-url">Supplier product link</Label>
                <input
                  id="c-supplier-url"
                  type="url"
                  inputMode="url"
                  {...register("supplier_url")}
                  className={cn(
                    inputCls(Boolean(errors.supplier_url)),
                    "font-mono text-caption lg:text-caption",
                  )}
                  placeholder="https://detail.1688.com/offer/…"
                />
                <ErrorText>
                  {errors.supplier_url?.message ?? fieldError(formError, "supplier_product_url")}
                </ErrorText>
              </div>
              <div className="mt-3">
                <Label htmlFor="c-landed">Landed cost per unit (CNY)</Label>
                <input
                  id="c-landed"
                  inputMode="decimal"
                  {...register("landed_cny")}
                  className={cn(inputCls(Boolean(errors.landed_cny ?? fieldError(formError, "landed_cost_cny"))), "font-mono")}
                  placeholder="Needed to publish"
                />
                <ErrorText>{errors.landed_cny?.message ?? fieldError(formError, "landed_cost_cny")}</ErrorText>
                {landedGhs ? (
                  <p className="mt-1 font-mono text-caption text-secondary-text">
                    ≈ GHS {formatWhole(landedGhs)} at today&apos;s rate
                  </p>
                ) : null}
              </div>
            </Section>

            {canPublish ? (
              <Section title="Launch notifications" className="sm:col-span-2 lg:col-span-1">
                <LaunchNotificationsFields state={launch} categoryPicked={Boolean(category)} />
                <Link
                  href="/ops/messaging"
                  className="mt-1 inline-block text-caption font-semibold text-accent hover:underline"
                >
                  Edit message templates
                </Link>
              </Section>
            ) : null}
          </div>
        </div>

        {/* Phones: the actions sit at the end of the form, stacked full width - in the
            page flow, so they can never push the page wider than the screen. */}
        <div className="mt-4 flex flex-col gap-2 sm:hidden">
          {canPublish ? (
            <Button
              intent="success"
              size="mobile"
              block
              onClick={askPublish}
              disabled={pending || !fxRate}
              title={fxRate ? undefined : "Add a CNY→GHS FX rate before publishing (Catalog → FX rates)."}
            >
              Publish campaign
            </Button>
          ) : null}
          <Button intent="ghost" size="mobile" block onClick={saveDraft} disabled={pending} loading={pending && !confirm}>
            Save draft
          </Button>
          {canPublish && !fxRate ? <p className="text-center text-caption text-secondary-text">Add a CNY→GHS FX rate before publishing (Catalog → FX rates).</p> : null}
        </div>
      </form>
      <PublishConfirmDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        onConfirm={publish}
        pending={pending}
        confirmDisabled={launch.status === "loading"}
        summary={
          confirm ? { ...confirm, reach: launch.reach } : { moqTarget: 0, closes: "", tiers: "" }
        }
      />
      {live ? (
        <CampaignLiveDialog
          open
          onClose={() => router.push(`/ops/campaigns/${live.id}`)}
          campaignId={live.id}
          code={live.code}
          title={live.title}
          shareUrl={live.shareUrl}
          broadcast={live.broadcast}
        />
      ) : null}

      <SupplierQuickAdd
        open={supplierModal}
        onClose={() => setSupplierModal(false)}
        onCreated={(option) => {
          setValue("supplier", option.id, { shouldValidate: true });
          setLabels((l) => ({ ...l, supplier: option.label, terms: "" }));
          setSupplierModal(false);
        }}
      />
      <CategoryQuickAdd
        open={categoryModal}
        onClose={() => setCategoryModal(false)}
        onCreated={(option) => {
          setValue("category", option.id, { shouldValidate: true });
          setLabels((l) => ({ ...l, category: option.label }));
          setCategoryModal(false);
        }}
      />
    </>
  );
}
