"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { format, parseISO } from "date-fns";
import { Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button, Callout, Checkbox, Field, Input, Pill, Textarea } from "@/components/ui";
import { AuthFormError } from "@/features/auth/components/auth-form-error";
import { fieldError, type ActionError } from "@/features/auth/types";
import { OpsPageBar, PageBarTitle } from "@/features/ops/components/page-bar";
import { cleanAmount, isAmount } from "@/lib/format/amount-input";

import { updateCampaign } from "../actions";
import { campaignStatusMeta } from "../format";
import type { CampaignAdmin } from "../types";
import { FormSection } from "./form-section";

const schema = z.object({
  title: z.string().trim().min(1, "Required"),
  description: z.string().optional(),
  moq: z.string().refine((v) => {
    const n = Number.parseInt(v, 10);
    return Number.isFinite(n) && n > 0;
  }, "Enter a number"),
  cap: z.string().optional(),
  landed_cny: z
    .string()
    .optional()
    .refine((v) => !v?.trim() || isAmount(cleanAmount(v)), "Numbers only, e.g. 24999 or 24,999.50"),
  supplier_url: z
    .string()
    .trim()
    .max(500, "Keep it under 500 characters")
    .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Paste the full link, starting with https://"),
  keep_selling: z.boolean(),
});
type Values = z.infer<typeof schema>;

/**
 * Edit the campaign's own fields - laid out like "Create campaign": page bar
 * with the actions, card sections on the left, a summary card on the right.
 * MOQ is read-only once tiers lock (a buyer has paid).
 */
export function CampaignEditForm({ campaign }: { campaign: CampaignAdmin }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<ActionError | null>(null);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: {
      title: campaign.title,
      description: campaign.description ?? "",
      moq: String(campaign.moq_target),
      cap: campaign.per_buyer_cap != null ? String(campaign.per_buyer_cap) : "",
      landed_cny: campaign.landed_cost_cny ?? "",
      supplier_url: campaign.supplier_product_url ?? "",
      keep_selling: Boolean(campaign.keep_selling_after_moq),
    },
  });

  // Field errors the form shows next to a field; anything else goes in the message by the Save button.
  const shownFields = new Set(["title", "description", "moq_target", "per_buyer_cap", "landed_cost_cny", "supplier_product_url"]);
  const otherErrors = Object.entries(formError?.fieldErrors ?? {})
    .filter(([name]) => !shownFields.has(name))
    .map(([name, msgs]) => `${name.replace(/_/g, " ")}: ${msgs.join(" ")}`);

  /** Bring the first field with an error into view (the Save button may be far below it on phones). */
  function revealFirstError() {
    window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>('form [aria-invalid="true"]');
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus({ preventScroll: true });
    }, 60);
  }

  function onInvalid() {
    toast.error("Check the highlighted field before saving.");
    revealFirstError();
  }

  // The Save button also renders in the page bar (portalled outside the form); it targets the form by id.
  const formId = useId();

  function submit(values: Values) {
    setFormError(null);
    startTransition(async () => {
      const res = await updateCampaign(campaign.id, {
        title: values.title.trim(),
        description: values.description?.trim() || undefined,
        moq_target: Number.parseInt(values.moq, 10),
        per_buyer_cap: values.cap ? Number.parseInt(values.cap, 10) : null,
        keep_selling_after_moq: values.keep_selling,
        landed_cost_cny: cleanAmount(values.landed_cny) || null,   // "24,999" -> "24999"
        // "" clears a saved link; the API accepts an empty string for this field.
        supplier_product_url: values.supplier_url,
      });
      if (!res.ok) {
        setFormError(res.error);
        toast.error("Couldn’t save your changes - see the highlighted field.");
        revealFirstError();
        return;
      }
      router.push(`/ops/campaigns/${campaign.id}`);
    });
  }

  const back = `/ops/campaigns/${campaign.id}`;
  const actions = (
    <>
      <Button intent="ghost" size="desktop" className="h-7.5" type="button" onClick={() => router.push(back)} disabled={pending}>
        Cancel
      </Button>
      {/* form={formId}: on desktop this button is portalled into the top bar, outside the <form>. */}
      <Button intent="primary" size="desktop" className="h-7.5" type="submit" form={formId} loading={pending} disabled={!isDirty && !pending}>
        Save changes
      </Button>
    </>
  );

  const status = campaignStatusMeta(campaign.status);
  const moq = Math.max(1, campaign.moq_target);
  const pct = Math.min(100, Math.round((campaign.committed_units / moq) * 100));

  return (
    <form id={formId} noValidate onSubmit={handleSubmit(submit, onInvalid)} className="min-w-0">
      <OpsPageBar
        compactSearch
        title={
          <PageBarTitle
            crumbs={
              <>
                <Link href="/ops/campaigns" className="hover:text-ink hover:underline">
                  Campaigns
                </Link>
                <span className="mx-1">/</span>
                <Link href={back} className="font-mono hover:text-ink hover:underline">
                  {campaign.code}
                </Link>
                <span className="mx-1">/</span>Edit
              </>
            }
            title="Edit campaign"
          />
        }
        actions={<div className="hidden items-center gap-2 sm:flex">{actions}</div>}
      />

      <AuthFormError error={formError} />

      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_260px]">
        {/* ─────────── Fields ─────────── */}
        <div className="flex min-w-0 flex-col gap-3.5">
          <FormSection title="Campaign details" description="What buyers see on the campaign page.">
            <div className="flex flex-col gap-3">
              <Field label="Title" error={errors.title?.message ?? fieldError(formError, "title")}>
                {(f) => <Input {...f} {...register("title")} />}
              </Field>
              <Field label="Description" error={fieldError(formError, "description")}>{(f) => <Textarea {...f} {...register("description")} className="min-h-28" />}</Field>
            </div>
          </FormSection>

          <FormSection title="Target & limits" description="How many units unlock the order, and how many one buyer can take.">
            {campaign.tiers_locked ? (
              <Callout tone="info" className="mb-3">
                A buyer has paid, so the MOQ and price tiers are locked. You can still edit the copy, limits and sourcing.
              </Callout>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="MOQ target"
                error={errors.moq?.message ?? fieldError(formError, "moq_target")}
                hint={campaign.tiers_locked ? "Locked after the first payment." : undefined}
              >
                {(f) => (
                  <div className="relative">
                    <Input
                      {...f}
                      {...register("moq")}
                      inputMode="numeric"
                      readOnly={campaign.tiers_locked}
                      aria-readonly={campaign.tiers_locked || undefined}
                      className={campaign.tiers_locked ? "cursor-not-allowed bg-background-modal pr-9 font-mono text-secondary-text" : "font-mono"}
                    />
                    {campaign.tiers_locked ? <Lock className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted" aria-hidden /> : null}
                  </div>
                )}
              </Field>
              <Field label="Per-buyer cap" hint="Leave empty for no limit." error={fieldError(formError, "per_buyer_cap")}>
                {(f) => <Input {...f} {...register("cap")} inputMode="numeric" placeholder="No limit" className="font-mono" />}
              </Field>
            </div>
            <div className="mt-3.5 border-border-hairline border-t pt-3.5">
              <Controller
                control={control}
                name="keep_selling"
                render={({ field }) => (
                  <Checkbox checked={field.value} onChange={(e) => field.onChange(e.target.checked)}>
                    Keep selling after the target is met
                  </Checkbox>
                )}
              />
            </div>
          </FormSection>

          <FormSection title="Sourcing" description="Used for margins and the purchase order. Never shown to buyers.">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <Field label="Landed cost (CNY)" error={errors.landed_cny?.message ?? fieldError(formError, "landed_cost_cny")}>
                {(f) => <Input {...f} {...register("landed_cny")} inputMode="decimal" className="font-mono" />}
              </Field>
              <Field label="Supplier product link" error={errors.supplier_url?.message ?? fieldError(formError, "supplier_product_url")}>
                {(f) => <Input {...f} {...register("supplier_url")} type="url" inputMode="url" placeholder="https://detail.1688.com/offer/…" />}
              </Field>
            </div>
          </FormSection>
        </div>

        {/* ─────────── Summary ─────────── */}
        <aside className="flex min-w-0 flex-col gap-3.5">
          <FormSection title="Summary" action={<Pill tone={status.tone}>{status.label}</Pill>}>
            <p className="font-mono text-caption text-secondary-text">{campaign.code}</p>
            <p className="mt-0.5 font-semibold text-body text-ink">{campaign.title}</p>
            {campaign.product_title ? <p className="text-caption text-secondary-text">{campaign.product_title}</p> : null}

            <div className="mt-3.5">
              <div className="flex items-baseline justify-between font-mono text-caption">
                <span className="text-ink">
                  {campaign.committed_units} / {campaign.moq_target}
                </span>
                <span className="text-secondary-text">{pct}%</span>
              </div>
              <div
                className="mt-1 h-1.5 overflow-hidden rounded-full bg-progress-track"
                role="progressbar"
                aria-label="Units towards MOQ"
                aria-valuenow={campaign.committed_units}
                aria-valuemin={0}
                aria-valuemax={campaign.moq_target}
              >
                <div className={pct >= 100 ? "h-full bg-progress-complete" : "h-full bg-progress-fill"} style={{ width: `${pct}%` }} />
              </div>
            </div>

            <dl className="mt-3.5 flex flex-col gap-1.5 border-border-hairline border-t pt-3.5 text-caption">
              <div className="flex justify-between gap-3">
                <dt className="text-secondary-text">Deadline</dt>
                <dd className="text-right font-mono text-ink">{format(parseISO(campaign.deadline), "d MMM yyyy, HH:mm")}</dd>
              </div>
              {campaign.category_name ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-secondary-text">Category</dt>
                  <dd className="truncate text-right text-ink">{campaign.category_name}</dd>
                </div>
              ) : null}
              {campaign.supplier_name ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-secondary-text">Supplier</dt>
                  <dd className="truncate text-right text-ink">{campaign.supplier_name}</dd>
                </div>
              ) : null}
            </dl>
          </FormSection>
        </aside>
      </div>

      {/* Next to the Save button too, so a failed save is never silent - wherever you are on the page. */}
      {formError ? (
        <Callout tone="error" className="mt-4">
          {formError.detail}
          {otherErrors.length ? <span className="mt-1 block">{otherErrors.join(" ")}</span> : null}
        </Callout>
      ) : null}
      {/* Phones: the actions sit at the end of the form, stacked full width. */}
      <div className="mt-4 flex flex-col gap-2 sm:hidden">
        <Button intent="primary" size="mobile" block type="submit" form={formId} loading={pending} disabled={!isDirty && !pending}>
          Save changes
        </Button>
        <Button intent="ghost" size="mobile" block type="button" onClick={() => router.push(back)} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
