"use client";

import Link from "next/link";

import { InfoNote, MobileRow, MobileRows, Pill, TimePicker } from "@/components/ui";
import type { MessageTemplate } from "@/features/messaging/types";
import { cn } from "@/lib/cn";

import { channelStatus } from "../channel-status";
import type { ChannelConfig } from "../types";
import { ChoiceSetting, Grid, NumberSetting, SettingsCard, ToggleSetting } from "./fields";
import { useSettings } from "./settings-shell";
import { CountryListSetting } from "./country-list-setting";

const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";
const CHANNEL_LABEL: Record<string, string> = { push: "Push (app)", sms: "SMS", whatsapp: "WhatsApp", email: "Email" };
const CHANNEL_ORDER = ["push", "sms", "whatsapp", "email"];
const MATRIX_CHANNELS = ["push", "sms", "whatsapp"] as const;

/** Buyer-facing names for template trigger events. */
export const EVENT_LABEL: Record<string, string> = {
  "campaign.moq_reached": "Target reached, order placed",
  "campaign.t_minus_24h": "Campaign closing in 24h",
  "campaign.cancelled": "Campaign failed, refund queued",
  "shipment.stage_change": "Shipment stage changed",
  "refund.completed": "Refund paid",
  "refund.failed": "Refund failed",
  "shipment.out_for_delivery": "Out for delivery",
  "order.paid": "Payment received",
  "payment.failed": "Payment failed",
};

// The status pill lives in ../channel-status (shared with the Channel providers panel).
export { channelStatus } from "../channel-status";

function costLabel(cost: string | undefined): string {
  const n = Number(cost);
  return !cost || !Number.isFinite(n) || n === 0 ? "free" : `₵${n.toFixed(2)}`;
}

/** Settings → Notifications (wireframe 40). */
export function NotificationsTab({ channels, templates }: { channels: ChannelConfig[]; templates: MessageTemplate[] }) {
  const s = useSettings();
  const sortedChannels = [...channels].sort((a, b) => CHANNEL_ORDER.indexOf(a.channel) - CHANNEL_ORDER.indexOf(b.channel));
  const triggered = templates.filter((t) => t.trigger_event).sort((a, b) => (EVENT_LABEL[a.trigger_event ?? ""] ? 0 : 1) - (EVENT_LABEL[b.trigger_event ?? ""] ? 0 : 1));
  const digestTime = s.get<string>("notifications", "daily_digest_time");

  function toggle(t: MessageTemplate, channel: string) {
    const current = s.templateChannels(t);
    s.setTemplateChannels(t.id, current.includes(channel) ? current.filter((c) => c !== channel) : [...current, channel]);
  }

  return (
    <>
      <SettingsCard
        title="Channels"
        action={
          <Link href="/ops/settings?tab=channels" className="font-semibold text-accent text-body hover:underline">
            Providers
          </Link>
        }
      >
        {sortedChannels.length === 0 ? (
          <p className="text-body text-secondary-text">No channels configured.</p>
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-box border border-border-card md:block">
              <table className="w-full min-w-[620px] border-collapse text-body">
                <thead className="border-border-hairline border-b bg-table-head">
                  <tr>
                    {["Channel", "Status", "Cost", "Provider", "Use for"].map((h, i) => (
                      <th key={h} className={cn(HEAD, i === 0 && "pl-3")}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sortedChannels.map((c) => {
                    const st = channelStatus(c);
                    return (
                      <tr key={c.id} className="border-border-hairline border-b last:border-0">
                        <td className="px-3 py-2.5 text-ink">{CHANNEL_LABEL[c.channel] ?? c.channel}</td>
                        <td className="px-3 py-2.5">
                          <Pill tone={st.tone} className="rounded-input-sm px-1.5 font-semibold">
                            {st.label}
                          </Pill>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-ink">{costLabel(c.cost)}</td>
                        <td className="px-3 py-2.5 text-ink">{c.provider || "-"}</td>
                        <td className="px-3 py-2.5 text-ink">{c.use_for || "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <MobileRows>
              {sortedChannels.map((c) => {
                const st = channelStatus(c);
                return (
                  <MobileRow
                    key={c.id}
                    title={CHANNEL_LABEL[c.channel] ?? c.channel}
                    trailing={costLabel(c.cost)}
                    meta={`${c.provider || "-"} · ${c.use_for || "-"}`}
                    status={
                      <Pill tone={st.tone} className="rounded-input-sm px-1.5 font-semibold">
                        {st.label}
                      </Pill>
                    }
                  />
                );
              })}
            </MobileRows>
          </>
        )}
      </SettingsCard>

      <SettingsCard
        title="What triggers a message"
        action={
          <Link href="/ops/messaging" className="font-semibold text-accent text-body hover:underline">
            Open Messaging
          </Link>
        }
      >
        {triggered.length === 0 ? (
          <p className="text-body text-secondary-text">No templates have a trigger yet. Add one in Messaging.</p>
        ) : (
          <div className="overflow-x-auto rounded-box border border-border-card">
            <table className="w-full min-w-[560px] border-collapse text-body">
              <thead className="border-border-hairline border-b bg-table-head">
                <tr>
                  <th className={`${HEAD} pl-3`}>Event</th>
                  {MATRIX_CHANNELS.map((c) => (
                    <th key={c} className={cn(HEAD, "text-center")}>
                      {c === "whatsapp" ? "WhatsApp" : c === "sms" ? "SMS" : "Push"}
                    </th>
                  ))}
                  <th className={HEAD}>Template</th>
                </tr>
              </thead>
              <tbody>
                {triggered.map((t) => {
                  const on = s.templateChannels(t);
                  const draft = t.state !== "active";
                  const event = t.trigger_event ?? "";
                  return (
                    <tr key={t.id} className="border-border-hairline border-b last:border-0">
                      <td className="px-3 py-2.5 text-ink">{EVENT_LABEL[event] ?? event}</td>
                      {MATRIX_CHANNELS.map((c) => (
                        <td key={c} className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            aria-label={`${EVENT_LABEL[event] ?? event} by ${c}`}
                            checked={on.includes(c)}
                            disabled={!s.canEdit}
                            onChange={() => toggle(t, c)}
                            className="size-3.5 accent-accent"
                          />
                        </td>
                      ))}
                      <td className="px-3 py-2.5">
                        <Link href={`/ops/messaging?template=${t.id}`} className={cn("font-mono hover:underline", draft ? "text-muted" : "text-accent")}>
                          {t.key}
                        </Link>
                        {draft ? <span className="font-mono text-muted"> · draft</span> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <InfoNote>
          Templates and per-channel copy live in{" "}
          <Link href="/ops/messaging" className="font-semibold underline">
            Messaging
          </Link>
          . This page only decides which channels each event uses.
        </InfoNote>
      </SettingsCard>

      <SettingsCard title="Sending rules">
        <Grid>
          <QuietHours />
          <NumberSetting group="notifications" k="max_marketing_per_week" label="Max marketing messages" suffix="per buyer per week" />
          <ChoiceSetting group="notifications" k="opt_out_policy" label="Buyer opt-out respected" />
        </Grid>
        <ToggleSetting group="notifications" k="batch_shipment_updates" title="Batch shipment updates per container" hint="One message per buyer when the batch moves, not per scan." />
        <ToggleSetting group="notifications" k="buyer_channel_choice" title="Let buyers choose channels per event type" hint="Their preferences live in their app account." />
      </SettingsCard>

      <SettingsCard title="Staff alerts">
        <Grid cols={2}>
          <ChoiceSetting group="notifications" k="staff_alert_target_reached" label="Target reached" />
          <ChoiceSetting group="notifications" k="staff_alert_refund_overdue" label="Refund older than 4 days" />
          <ChoiceSetting group="notifications" k="staff_alert_po_overdue" label="PO overdue vs lead time" />
          <ChoiceSetting group="notifications" k="staff_alert_float_cover" label="Float cover below minimum" />
        </Grid>
        <ToggleSetting group="notifications" k="daily_digest_enabled" title={`Daily ${digestTime} ops digest`} hint="Campaigns closing today, MOQ actions waiting, refunds due." />
        <p className="text-caption text-secondary-text">
          These are the team defaults. Each person can fine-tune theirs under My account → My notifications.
        </p>
      </SettingsCard>

      <SettingsCard title="Sign-in codes by text">
        <CountryListSetting
          group="notifications"
          k="otp_allowed_countries"
          label="Countries that can receive codes"
          hint="Phone fields on sign-up and login offer exactly these countries. Ghana uses Sailup; others use Twilio - enable the same countries in Twilio's Geo permissions."
        />
        <CountryListSetting
          group="notifications"
          k="email_code_countries"
          label="Countries that verify by email"
          lockGhana={false}
          exclude={["GH"]}
          hint="For countries we can't text yet (e.g. US, Canada): sign-up asks for an email and every code goes there. Don't list a country in both."
        />
        <Grid>
          <NumberSetting group="notifications" k="otp_per_number_hour" label="Codes per number, per hour" />
          <NumberSetting group="notifications" k="otp_per_number_day" label="Codes per number, per day" />
          <NumberSetting group="notifications" k="otp_per_ip_hour" label="Codes per network, per hour" />
        </Grid>
      </SettingsCard>
    </>
  );
}

/** "21:00 – 07:00 GMT" - two times in one field. */
function QuietHours() {
  const s = useSettings();
  const start = s.get<string>("notifications", "quiet_hours_start");
  const end = s.get<string>("notifications", "quiet_hours_end");
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-medium text-label text-secondary-text">Quiet hours</span>
      <span className="flex flex-wrap items-center gap-2">
        <TimePicker label="Quiet hours start" disabled={!s.canEdit} value={start} onValueChange={(v) => s.set("notifications", "quiet_hours_start", v)} />
        <span className="text-body text-secondary-text">to</span>
        <TimePicker label="Quiet hours end" disabled={!s.canEdit} value={end} onValueChange={(v) => s.set("notifications", "quiet_hours_end", v)} />
        <span className="text-body text-secondary-text">GMT</span>
      </span>
      <span className="text-caption text-secondary-text">Money events ignore quiet hours.</span>
    </div>
  );
}
