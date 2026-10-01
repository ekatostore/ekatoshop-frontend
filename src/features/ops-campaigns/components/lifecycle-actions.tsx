"use client";

import { format, parseISO } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, Textarea } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { formatWhole } from "@/lib/format/money";

import { cancelCampaign, failAndRefund, publishCampaign, type PublishResult } from "../actions";
import { publishBlockers } from "../format";
import { shortCode, tierBands } from "../metrics";
import type { CampaignAdmin } from "../types";
import { ExtendDeadlineDialog } from "./extend-deadline-dialog";
import { LaunchNotificationsFields, useLaunchNotifications } from "./launch-notifications";
import { NudgeComposer } from "./nudge-composer";
import { CampaignLiveDialog, PublishConfirmDialog } from "./publish-dialogs";

type Run = (fn: () => Promise<{ ok: boolean; error?: { detail: string } }>, onOk: () => void) => void;

function useRun(): [boolean, Run] {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run: Run = (fn, onOk) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) {
        toast.error(res.error?.detail ?? "Something went wrong.");
        return;
      }
      onOk();
      router.refresh();
    });
  return [pending, run];
}

export function publishSummary(campaign: CampaignAdmin) {
  return {
    moqTarget: campaign.moq_target,
    closes: format(parseISO(campaign.deadline), "d MMM HH:mm"),
    tiers: tierBands(campaign.tiers).map((b) => formatWhole(b.tier.unit_price_ghs)).join(" / ") || "-",
    extra: campaign.landed_cost_ghs
      ? { label: "Landed cost", value: `₵${formatWhole(campaign.landed_cost_ghs)} / unit` }
      : undefined,
  };
}

/**
 * Top-bar actions for a campaign, as designed: Extend deadline · Edit · Nudge
 * buyers when live; Publish (confirm with launch notifications → live modal)
 * while a draft.
 */
export function CampaignHeaderActions({
  campaign,
  participants,
  canApprove,
  canNudge,
  canEdit,
  fxMissing,
}: {
  campaign: CampaignAdmin;
  participants: number;
  canApprove: boolean;
  /** campaigns:approve or messaging:create. */
  canNudge: boolean;
  canEdit: boolean;
  fxMissing: boolean;
}) {
  const router = useRouter();
  const [publishing, startPublish] = useTransition();
  const [extendOpen, setExtendOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [nudgeOpen, setNudgeOpen] = useState(false);
  const [published, setPublished] = useState<PublishResult | null>(null);
  const isDraft = campaign.status === "draft";
  const launch = useLaunchNotifications(campaign.category, isDraft && canApprove && publishOpen);

  function publish() {
    startPublish(async () => {
      const res = await publishCampaign(campaign.id, launch.notify);
      if (!res.ok) {
        toast.error(res.error.detail);
        return;
      }
      setPublishOpen(false);
      setPublished(res.data);
      router.refresh();
    });
  }

  const isLiveish = campaign.status === "live" || campaign.status === "closing";
  const blockers = [...publishBlockers(campaign), ...(fxMissing ? ["Add a CNY→GHS FX rate."] : [])];
  const btn = buttonVariants({ intent: "ghost", size: "desktop", className: "h-[30px]" });

  return (
    <>
      {isLiveish && canEdit ? (
        <button type="button" className={`${btn} hidden sm:inline-flex`} onClick={() => setExtendOpen(true)}>
          Extend deadline
        </button>
      ) : null}
      {canEdit ? (
        <Link href={`/ops/campaigns/${campaign.id}/edit`} className={`${btn} hidden sm:inline-flex`}>
          Edit
        </Link>
      ) : null}
      {isLiveish && canNudge ? (
        <Button
          size="desktop"
          className="h-[30px]"
          disabled={participants === 0}
          title={participants === 0 ? "Nobody has committed yet." : undefined}
          onClick={() => setNudgeOpen(true)}
        >
          Nudge {participants} buyer{participants === 1 ? "" : "s"}
        </Button>
      ) : null}
      {campaign.status === "draft" && canApprove ? (
        <Button
          intent="success"
          size="desktop"
          className="h-[30px]"
          disabled={blockers.length > 0}
          title={blockers.length > 0 ? blockers.join(" ") : undefined}
          onClick={() => setPublishOpen(true)}
        >
          Publish campaign
        </Button>
      ) : null}

      <PublishConfirmDialog
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        pending={publishing}
        summary={{ ...publishSummary(campaign), reach: launch.reach }}
        notifications={<LaunchNotificationsFields state={launch} categoryPicked />}
        confirmDisabled={launch.status === "loading"}
        onConfirm={publish}
      />
      <CampaignLiveDialog
        open={published !== null}
        onClose={() => setPublished(null)}
        campaignId={campaign.id}
        code={shortCode(campaign.code)}
        title={campaign.title}
        shareUrl={published?.shareUrl || campaign.share_url}
        broadcast={published?.broadcast}
      />
      {isLiveish && canNudge ? (
        <NudgeComposer open={nudgeOpen} onClose={() => setNudgeOpen(false)} campaign={campaign} />
      ) : null}

      {isLiveish && canEdit ? (
        <ExtendDeadlineDialog open={extendOpen} onClose={() => setExtendOpen(false)} campaign={campaign} />
      ) : null}
    </>
  );
}

/** Mobile overflow for the header actions hidden below `sm`. */
export function CampaignMobileActions({ campaign, canEdit }: { campaign: CampaignAdmin; canEdit: boolean }) {
  const isLiveish = campaign.status === "live" || campaign.status === "closing";
  if (!canEdit) return null;
  return (
    <div className="flex gap-2 sm:hidden">
      <Link href={`/ops/campaigns/${campaign.id}/edit`} className={buttonVariants({ intent: "ghost", size: "desktop", block: true })}>
        Edit
      </Link>
      {isLiveish ? <ExtendInline campaign={campaign} /> : null}
    </div>
  );
}

function ExtendInline({ campaign }: { campaign: CampaignAdmin }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button intent="ghost" size="desktop" block onClick={() => setOpen(true)}>
        Extend deadline
      </Button>
      <ExtendDeadlineDialog open={open} onClose={() => setOpen(false)} campaign={campaign} variant="sheet" />
    </>
  );
}

/** Publish readiness checklist for drafts. */
export function PublishChecklist({ campaign, fxMissing }: { campaign: CampaignAdmin; fxMissing: boolean }) {
  const blockers = [
    ...publishBlockers(campaign),
    ...(fxMissing ? ["No CNY→GHS FX rate exists yet - add one under Catalog → FX rates."] : []),
  ];
  if (campaign.status !== "draft" || blockers.length === 0) return null;
  return (
    <Callout tone="warn" title="Before you can publish">
      <ul className="list-inside list-disc">
        {blockers.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
      {fxMissing ? (
        <Link href="/ops/catalog?tab=fx" className="mt-2 inline-block font-medium text-accent hover:underline">
          Add an FX rate
        </Link>
      ) : null}
    </Callout>
  );
}

/** Irreversible controls: cancel, and fail & refund (money permission). */
export function CampaignDangerZone({
  campaign,
  canEdit,
  canMoney,
}: {
  campaign: CampaignAdmin;
  canEdit: boolean;
  canMoney: boolean;
}) {
  const router = useRouter();
  const [pending, run] = useRun();
  const [, startTransition] = useTransition();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [failOpen, setFailOpen] = useState(false);
  const [failError, setFailError] = useState<string | null>(null);
  const [failing, setFailing] = useState(false);

  const isTerminal = campaign.status === "cancelled" || campaign.status === "failed";
  const canFail = ["live", "closing", "target_met"].includes(campaign.status);
  const showCancel = !isTerminal && canEdit;
  const showFail = canMoney && canFail;
  if (!showCancel && !showFail) return null;

  function doFail() {
    setFailError(null);
    setFailing(true);
    startTransition(async () => {
      const res = await failAndRefund(campaign.id);
      setFailing(false);
      if (!res.ok) {
        setFailError(res.error.detail);
        return;
      }
      setFailOpen(false);
      toast.success(`Campaign failed - ${res.data.refunds} refund(s) queued`);
      router.refresh();
    });
  }

  return (
    <section className="flex flex-col gap-3 rounded-card border border-danger-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-semibold text-title text-ink">End this campaign</h2>
        <p className="text-caption text-secondary-text">Held orders are refunded. This can&apos;t be undone.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {showCancel ? (
          <Button intent="danger" size="desktop" onClick={() => setCancelOpen(true)}>
            Cancel campaign
          </Button>
        ) : null}
        {showFail ? (
          <Button intent="danger" size="desktop" onClick={() => setFailOpen(true)}>
            Fail &amp; refund
          </Button>
        ) : null}
      </div>

      <Dialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel this campaign?"
        description="Held orders are refunded. This can't be undone."
        footer={
          <>
            <Button intent="ghost" size="desktop" onClick={() => setCancelOpen(false)} disabled={pending}>
              Keep it
            </Button>
            <Button
              intent="danger"
              size="desktop"
              loading={pending}
              onClick={() =>
                run(
                  () => cancelCampaign(campaign.id, cancelReason.trim()),
                  () => {
                    setCancelOpen(false);
                    toast.success("Campaign cancelled");
                  },
                )
              }
            >
              Cancel campaign
            </Button>
          </>
        }
      >
        <Field label="Reason (optional)">
          {(f) => <Textarea {...f} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} className="min-h-16" />}
        </Field>
      </Dialog>

      <Dialog
        open={failOpen}
        onClose={() => setFailOpen(false)}
        title="Fail this campaign & refund?"
        description="Refunds every held order on this campaign. Use when it won't reach its target. This can't be undone."
        footer={
          <>
            <Button intent="ghost" size="desktop" onClick={() => setFailOpen(false)} disabled={failing}>
              Keep it
            </Button>
            <Button intent="danger" size="desktop" loading={failing} onClick={doFail}>
              Fail &amp; refund
            </Button>
          </>
        }
      >
        {failError ? <Callout tone="error">{failError}</Callout> : null}
      </Dialog>
    </section>
  );
}
