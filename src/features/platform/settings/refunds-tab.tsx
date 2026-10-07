"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, InfoNote, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";

import { updateSettings } from "../actions";
import { ChoiceSetting, Grid, NumberSetting, SettingsCard, ToggleSetting } from "./fields";
import { useSettings } from "./settings-shell";

type I18n = Partial<Record<string, { text: string; status?: "draft" | "published" }>>;
const MAX_TRANSLATION = 400;

/** Settings → Refunds (wireframe 40). */
export function RefundsTab() {
  const s = useSettings();
  const text = s.get<string>("refund", "policy_text") ?? "";
  const i18n = (s.get<I18n>("refund", "policy_text_i18n") ?? {}) as I18n;
  const tw = i18n.tw;
  const [translating, setTranslating] = useState(false);
  const [preview, setPreview] = useState<"en" | "tw" | null>(null);
  const days = s.get<number>("refund", "escalate_after_days");

  return (
    <>
      <SettingsCard title="Refund policy">
        <Grid cols={2}>
          <NumberSetting group="refund" k="sla_working_days" label="Refund SLA after a failed campaign" suffix="working days" />
          <ChoiceSetting group="refund" k="free_cancellation" label="Free buyer cancellation" />
          <ChoiceSetting group="refund" k="auto_cancel_at_deadline" label="Auto-cancel at deadline" />
          <ChoiceSetting group="refund" k="destination" label="Refund destination" />
        </Grid>
      </SettingsCard>

      <SettingsCard
        title="Policy text shown to customers"
        action={
          <button type="button" onClick={() => setPreview("en")} className="font-semibold text-accent text-body hover:underline">
            Preview on campaign page
          </button>
        }
      >
        <div className="-mt-2 flex flex-col gap-1.5">
          <label htmlFor="policy-text" className="text-caption text-secondary-text">
            Appears on campaign pages, checkout and the help centre
          </label>
          <Textarea
            id="policy-text"
            value={text}
            disabled={!s.canEdit}
            onChange={(e) => s.set("refund", "policy_text", e.target.value)}
            className="min-h-20"
            placeholder="Your payment is held, not spent, while a campaign is open…"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-caption">
            <span className="text-secondary-text">{text.length} characters · English</span>
            {s.canEdit ? (
              <button type="button" onClick={() => setTranslating(true)} className="font-semibold text-accent hover:underline">
                {tw?.text ? `Edit Twi translation${tw.status === "published" ? "" : " (draft)"}` : "Add Twi translation"}
              </button>
            ) : null}
          </div>
        </div>
      </SettingsCard>

      <SettingsCard title="Processing">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <ChoiceSetting group="refund" k="payout_batching" label="Payout batching" />
          <NumberSetting group="refund" k="instant_limit" label="Instant refund limit" suffix="GHS" />
          <NumberSetting group="refund" k="second_approval_from" label="Second approver from (payments and refunds)" suffix="GHS" />
          <NumberSetting group="refund" k="review_after_refunds" label="Hold for review after" suffix="refunds in 30 days" />
          <NumberSetting group="refund" k="low_balance_alert" label="Alert when Paystack balance is below" suffix="GHS" />
          <RetrySetting />
          <ChoiceSetting group="refund" k="approval_role" label="Approval required" />
        </div>
        <ToggleSetting group="refund" k="escalate_enabled" title={`Escalate refunds older than ${days} days`} hint="Flags them red in the refund queue and emails Finance." />
        <ToggleSetting group="refund" k="offer_store_credit" title="Offer store credit as an alternative" hint="Buyer must accept in-app; never applied automatically." />
        <ToggleSetting
          group="refund"
          k="allow_partial"
          title="Allow partial refunds"
          hint={s.get<boolean>("refund", "allow_partial") ? "On - staff can refund part of an order." : "Off - group orders are refunded whole."}
        />
      </SettingsCard>

      <SettingsCard title="Damaged or wrong item">
        <Grid cols={2}>
          <NumberSetting group="refund" k="damage_window_hours" label="Reporting window" suffix="hours from delivery" />
          <ChoiceSetting group="refund" k="damage_default_resolution" label="Default resolution" />
        </Grid>
        <InfoNote tone="warn">Claims outside the window go to support as a manual case - they never auto-refund.</InfoNote>
      </SettingsCard>

      {translating ? <PolicyTranslationDialog onClose={() => setTranslating(false)} onPreview={() => setPreview("tw")} /> : null}
      <Dialog open={preview !== null} onClose={() => setPreview(null)} size="md" title="On the campaign page" description="How buyers see the policy under the Join button.">
        <div className="rounded-box border border-border-card bg-table-head p-4">
          <p className="mb-1 font-semibold text-body text-ink">{preview === "tw" ? "Sika a wode tua" : "If the group target isn’t reached"}</p>
          <p className="text-body text-secondary-text">{(preview === "tw" ? tw?.text || text : text) || "No policy text yet."}</p>
        </div>
      </Dialog>
    </>
  );
}

/** "2 attempts, 24h apart" - two numbers edited as one field. */
function RetrySetting() {
  const s = useSettings();
  const attempts = s.get<number>("refund", "payout_retry_attempts");
  const hours = s.get<number>("refund", "payout_retry_hours");
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-medium text-label text-secondary-text">Retry failed payouts</span>
      <span className="flex h-input-mobile items-center gap-1.5 rounded-input-sm border border-border bg-surface px-3 font-mono text-body-lg text-ink focus-within:border-accent lg:h-input-desktop">
        <input
          aria-label="Retry attempts"
          inputMode="numeric"
          disabled={!s.canEdit}
          value={attempts}
          onChange={(e) => s.set("refund", "payout_retry_attempts", Number.parseInt(e.target.value.replace(/\D/g, "") || "0", 10))}
          className="w-6 bg-transparent text-center outline-none"
        />
        attempts,
        <input
          aria-label="Hours between attempts"
          inputMode="numeric"
          disabled={!s.canEdit}
          value={hours}
          onChange={(e) => s.set("refund", "payout_retry_hours", Number.parseInt(e.target.value.replace(/\D/g, "") || "0", 10))}
          className="w-8 bg-transparent text-center outline-none"
        />
        h apart
      </span>
    </div>
  );
}

/**
 * Refund policy - Twi translation (settings editor). Saves straight away
 * (PUT platform/settings/refund/ {policy_text_i18n}) and mirrors the value
 * into the page draft so Save changes doesn't see it as pending.
 */
function PolicyTranslationDialog({ onClose, onPreview }: { onClose: () => void; onPreview: () => void }) {
  const s = useSettings();
  const english = s.get<string>("refund", "policy_text") ?? "";
  const i18n = (s.get<I18n>("refund", "policy_text_i18n") ?? {}) as I18n;
  const [tab, setTab] = useState<"tw" | "en">("tw");
  const [text, setText] = useState(i18n.tw?.text ?? "");
  const [published, setPublished] = useState(i18n.tw?.status === "published");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    setError(null);
    const next: I18n = { ...i18n, tw: { text: text.trim(), status: published ? "published" : "draft" } };
    startTransition(async () => {
      const res = await updateSettings("refund", { policy_text_i18n: next });
      if (!res.ok) {
        setError(res.error.fieldErrors?.policy_text_i18n?.[0] ?? res.error.detail);
        return;
      }
      s.set("refund", "policy_text_i18n", next);
      toast.success(published ? "Twi policy published" : "Twi translation saved as a draft");
      onClose();
    });
  }

  const tabCls = (on: boolean) => cn("-mb-px border-b-2 pb-2 text-body", on ? "border-ink font-semibold text-ink" : "border-transparent text-muted hover:text-ink");

  return (
    <Dialog
      open
      onClose={pending ? () => undefined : onClose}
      size="md"
      hideClose
      title="Refund policy - Twi translation"
      description="Shown to buyers whose app language is Twi. The English text stays the legal version."
      footer={
        <>
          <Button intent="ghost" size="desktop" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button size="desktop" loading={pending} disabled={text.length > MAX_TRANSLATION} onClick={save}>
            Save translation
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <Callout tone="error">{error}</Callout> : null}
        <div role="tablist" className="flex gap-5 border-border-hairline border-b">
          <button type="button" role="tab" aria-selected={tab === "tw"} className={tabCls(tab === "tw")} onClick={() => setTab("tw")}>
            Twi
          </button>
          <button type="button" role="tab" aria-selected={tab === "en"} className={tabCls(tab === "en")} onClick={() => setTab("en")}>
            English (source)
          </button>
          <button type="button" disabled title="Only English and Twi are supported so far" className="-mb-px pb-2 text-body text-muted opacity-60">
            + Add language
          </button>
        </div>

        {tab === "en" ? (
          <div className="flex flex-col gap-1.5">
            <p className="whitespace-pre-wrap rounded-box border border-border-card bg-table-head px-3.5 py-3 text-body text-secondary-text">{english || "No English policy text yet."}</p>
            <p className="text-caption text-secondary-text">Edit the English text on the Refunds tab - it’s the legal version.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-1.5">
              <span className="font-semibold text-body text-ink">English source</span>
              <p className="whitespace-pre-wrap rounded-box border border-border-card bg-table-head px-3.5 py-3 text-body text-secondary-text">{english || "No English policy text yet."}</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="policy-tw" className="font-semibold text-body text-ink">
                Twi
              </label>
              <Textarea id="policy-tw" value={text} onChange={(e) => setText(e.target.value)} className="min-h-28" placeholder="Sɛ campaign no da so reko so a…" />
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-caption">
                <span className={text.length > MAX_TRANSLATION ? "text-signal-bad" : "text-secondary-text"}>
                  {text.length} / {MAX_TRANSLATION} characters
                </span>
                <button type="button" onClick={onPreview} className="font-semibold text-accent hover:underline">
                  Preview on campaign page
                </button>
              </div>
            </div>
            <label className="flex items-center gap-2 text-body text-ink">
              <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="size-4 accent-accent" />
              Reviewed - show to Twi buyers (otherwise saved as a draft)
            </label>
            <InfoNote>Untranslated strings fall back to English, so a partial translation is safe to save.</InfoNote>
          </>
        )}
      </div>
    </Dialog>
  );
}
