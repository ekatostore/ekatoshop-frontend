"use client";

import { format } from "date-fns";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Chip, DatePicker, Dialog, Field, Tabs } from "@/components/ui";
import { bodiesByChannel } from "@/features/messaging/translations";
import type { TemplateTranslation } from "@/features/messaging/types";
import { api, unwrap } from "@/lib/api/client";
import { rawJson } from "@/lib/api/raw";
import { formatPesewasWhole, toPesewas } from "@/lib/format/money";

import { nudgeBuyers, sendNudgeTest } from "../actions";
import { shortCode } from "../metrics";
import type { AudienceReach, BroadcastChannel, CampaignAdmin } from "../types";
import { broadcastLine } from "./launch-notifications";
import { TemplateEditor } from "./template-editor";

const CHANNELS: { value: BroadcastChannel; label: string }[] = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "sms", label: "SMS" },
  { value: "push", label: "Push" },
];

const FALLBACK_BODY =
  "Only {{ units_to_moq }} units left before the {{ product }} group order is placed - closes {{ closes_in }}. Share with one person who needs it: {{ link }}";

const count = new Intl.NumberFormat("en-GH");

/** An audience chip. Only `sendable` ones can be picked - the nudge API sends to participants only today. */
interface AudienceOption {
  key: string;
  label: string;
  size: number | null;
  sendable: boolean;
}

/** Proposed GET campaigns/{id}/audiences/ row. */
interface CampaignAudienceRow {
  key: string;
  label: string;
  size: number;
  sendable: boolean;
}

interface TemplateRow {
  key: string;
  translations?: TemplateTranslation[];
}

/** "4h 12m" / "35m" from seconds, for the nudge cooldown. */
function waitLabel(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.max(1, Math.ceil((seconds % 3600) / 60));
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

export interface NudgeSelection {
  customerIds: string[];
  count: number;
}

/**
 * Broadcast composer for one campaign (wireframe 11): pick an audience, a
 * channel, edit the message, then send now, schedule, or test on yourself.
 * Also opened from the participants table's "Message selected" with a
 * selection, which becomes the audience.
 *
 * Data: GET notifications/templates/?search=campaign_nudge (wording) ·
 * GET notifications/audiences/?category= (list size, SMS unit cost) ·
 * proposed GET campaigns/{id}/audiences/ (viewed / saved counts).
 * Send: POST campaigns/{id}/nudge/ with one Idempotency-Key per opening.
 */
export function NudgeComposer({
  open,
  onClose,
  campaign,
  selection,
}: {
  open: boolean;
  onClose: () => void;
  campaign: CampaignAdmin;
  selection?: NudgeSelection | null;
}) {
  const participants = campaign.participants_count;
  const [channel, setChannel] = useState<BroadcastChannel>("whatsapp");
  const [bodies, setBodies] = useState<Record<string, string>>({});
  const [template, setTemplate] = useState(FALLBACK_BODY);
  const [templates, setTemplates] = useState<Partial<Record<string, string>>>({});
  const [audiences, setAudiences] = useState<AudienceOption[]>([]);
  const [smsUnitCost, setSmsUnitCost] = useState<string | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const [sendAt, setSendAt] = useState("");
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [testing, startTest] = useTransition();

  // Reset per opening; a fresh Idempotency-Key per opening.
  useEffect(() => {
    if (!open) return;
    setKey(crypto.randomUUID());
    setError(null);
    setNotice(null);
    setScheduling(false);
    setSendAt("");
  }, [open]);

  // Template wording (messaging:view). Falls back to a built-in draft.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    unwrap(api.GET("/api/v1/notifications/templates/", { params: { query: { search: "campaign_nudge" } } }))
      .then((page) => {
        const rows = ((page as { results?: TemplateRow[] })?.results ?? []) as TemplateRow[];
        const row = rows.find((r) => r.key === "campaign_nudge") ?? rows[0];
        // One body per language + channel; rows without a channel are the shared wording.
        const byChannel = bodiesByChannel(row?.translations, "en", ["sms", "push", "whatsapp"]);
        const shared = row?.translations?.find((t) => t.language === "en" && !t.channel)?.body ?? row?.translations?.[0]?.body;
        if (cancelled) return;
        setTemplates(byChannel);
        if (shared) setTemplate(shared);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Audience sizes: the proposed per-campaign endpoint, else the category list.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      const [perCampaign, reach] = await Promise.all([
        rawJson<CampaignAudienceRow[]>(`/api/v1/campaigns/campaigns/${campaign.id}/audiences/`).catch(() => null),
        unwrap(api.GET("/api/v1/notifications/audiences/", { params: { query: { category: campaign.category } } }))
          .then((rows) => (rows ?? []) as AudienceReach[])
          .catch(() => [] as AudienceReach[]),
      ]);
      if (cancelled) return;
      setSmsUnitCost(reach.find((r) => r.channel === "sms")?.unit_cost_ghs ?? null);
      if (perCampaign?.length) {
        setAudiences(
          perCampaign
            .filter((a) => a.key !== "participants")
            .map((a) => ({ key: a.key, label: a.label, size: a.size, sendable: a.sendable })),
        );
        return;
      }
      const list = reach.find((r) => r.channel === "whatsapp" && r.name);
      setAudiences([
        { key: "viewed_not_joined", label: "Viewed, didn't join", size: null, sendable: false },
        { key: "saved", label: "Saved it", size: null, sendable: false },
        ...(list ? [{ key: "category_list", label: list.name ?? "Category list", size: list.size, sendable: false }] : []),
      ]);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, campaign.id, campaign.category]);

  const body = bodies[channel] ?? templates[channel] ?? template;
  const recipients = selection?.count ?? participants;
  const segments = Math.max(1, Math.ceil(body.length / 160));
  const cost =
    channel === "push"
      ? "₵0.00"
      : channel === "sms" && smsUnitCost
        ? `₵${formatPesewasWhole(toPesewas(smsUnitCost) * recipients * segments)}`
        : channel === "whatsapp"
          ? "₵0.00"
          : "-";
  const scheduledDate = sendAt ? new Date(sendAt) : null;
  const scheduleValid = !scheduling || (scheduledDate !== null && scheduledDate.getTime() > Date.now());
  const channelLabel = CHANNELS.find((c) => c.value === channel)?.label ?? channel;

  function send() {
    setError(null);
    startTransition(async () => {
      const res = await nudgeBuyers(campaign.id, [channel], key, {
        body: body === template ? undefined : body,
        customerIds: selection?.customerIds,
        sendAt: scheduling && scheduledDate ? scheduledDate.toISOString() : undefined,
      });
      if (!res.ok) {
        setError(
          res.error.code === "nudge_cooldown"
            ? res.error.retryAfter
              ? `Buyers were nudged recently. You can nudge again in ${waitLabel(res.error.retryAfter)}.`
              : "Buyers were nudged in the last 6 hours. Try again later."
            : res.error.detail,
        );
        return;
      }
      const line = broadcastLine(res.data.queued);
      toast.success(
        scheduling && scheduledDate
          ? `Nudge scheduled for ${format(scheduledDate, "d MMM HH:mm")}`
          : line
            ? `Nudge queued: ${line}`
            : "Nudge queued",
      );
      onClose();
    });
  }

  function test() {
    setError(null);
    setNotice(null);
    startTest(async () => {
      const res = await sendNudgeTest(campaign.id, channel, body);
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      setNotice(`Test sent to you on ${channelLabel}.`);
    });
  }

  const title = `Nudge buyers - #${shortCode(campaign.code)}`;
  const busy = pending || testing;

  return (
    <Dialog
      open={open}
      onClose={busy ? () => undefined : onClose}
      size="xl"
      hideClose
      title={title}
      description={
        selection ? `Broadcast composer · ${selection.count} selected from Participants` : "Broadcast composer"
      }
      footerStart={
        <Button intent="ghost" size="desktop" loading={testing} disabled={pending || !body.trim()} onClick={test}>
          Send test to me
        </Button>
      }
      footer={
        <>
          <Button
            intent="ghost"
            size="desktop"
            disabled={busy}
            aria-pressed={scheduling}
            onClick={() => setScheduling((s) => !s)}
          >
            {scheduling ? "Send now instead" : "Schedule"}
          </Button>
          <Button
            size="desktop"
            loading={pending}
            disabled={testing || !key || !body.trim() || recipients === 0 || !scheduleValid}
            onClick={send}
          >
            {scheduling ? `Schedule for ${count.format(recipients)}` : `Send to ${count.format(recipients)}`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        {error ? <Callout tone="warn">{error}</Callout> : null}
        {notice ? <Callout tone="success">{notice}</Callout> : null}

        <div className="flex flex-col gap-1.5">
          <span className="font-medium text-label text-secondary-text">Audience</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Audience">
            <Chip selected>
              {selection ? "Selected buyers" : "Committed buyers"} · {count.format(recipients)}
            </Chip>
            {selection
              ? null
              : audiences.map((a) => (
                  <Chip
                    key={a.key}
                    disabled={!a.sendable}
                    title={a.sendable ? undefined : "Nudges go to committed buyers only for now."}
                  >
                    {a.label}
                    {a.size !== null ? ` · ${count.format(a.size)}` : ""}
                  </Chip>
                ))}
          </div>
        </div>

        <Tabs
          tabs={CHANNELS}
          value={channel}
          onValueChange={(v) => setChannel(v as BroadcastChannel)}
          className="-mb-1 border-b-0"
        />

        <TemplateEditor
          label={`${channelLabel} message`}
          value={body}
          onChange={(next) => setBodies((all) => ({ ...all, [channel]: next }))}
        />

        {scheduling ? (
          <Field quiet label="Send at" error={!scheduleValid && sendAt ? "Pick a time in the future." : undefined}>
            {(f) => (
              <DatePicker {...f} mode="datetime" value={sendAt} onChange={(e) => setSendAt(e.target.value)} />
            )}
          </Field>
        ) : null}

        <div className="flex items-center justify-between gap-3 font-mono text-caption text-secondary-text">
          <span>
            Est. cost {cost} ({channelLabel}
            {channel === "sms" ? `, ${segments} segment${segments === 1 ? "" : "s"}` : ""})
          </span>
          <span>{scheduling && scheduledDate ? `Sends ${format(scheduledDate, "d MMM HH:mm")}` : "Sends immediately"}</span>
        </div>

        <p className="text-caption text-muted">
          Buyers without this channel set up are skipped. Saved wording lives in{" "}
          <Link href="/ops/messaging" className="font-medium text-accent hover:underline">
            Messaging templates
          </Link>
          .
        </p>
      </div>
    </Dialog>
  );
}
