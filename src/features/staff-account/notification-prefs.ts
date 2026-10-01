import type { PermissionArea } from "@/features/auth/permissions";

import type { AlertChannel, MyNotificationPrefs } from "./types";

/**
 * Personal alert preferences (My notifications tab). The catalogue of staff
 * alerts, which ones a person sees (by the areas their role can view), the
 * starting defaults, and the one locked cell (security → email). Pure.
 */

export interface AlertDef {
  key: string;
  label: string;
  hint?: string;
  group: "Campaigns" | "Fulfilment" | "Money" | "You";
  /** Hidden unless the role can view this area; undefined = everyone. */
  area?: PermissionArea;
  defaults: AlertChannel[];
  /** Channels that can't be switched off (security). */
  locked?: AlertChannel[];
}

export const ALERTS: AlertDef[] = [
  { key: "target_reached", label: "A campaign hits its target", group: "Campaigns", area: "campaigns", defaults: ["badge", "email"] },
  { key: "closing_below_target", label: "Closing today below target", hint: "Campaigns under 80% on their last day", group: "Campaigns", area: "campaigns", defaults: ["badge"] },
  { key: "campaign_failed", label: "A campaign fails", group: "Campaigns", area: "campaigns", defaults: ["badge", "email"] },
  { key: "moq_action", label: "MOQ reached - PO to issue", group: "Fulfilment", area: "purchase_orders", defaults: ["badge", "email"] },
  { key: "po_overdue", label: "PO overdue vs lead time", group: "Fulfilment", area: "purchase_orders", defaults: ["badge"] },
  { key: "shipment_exception", label: "Shipment held or delayed", group: "Fulfilment", area: "shipments", defaults: ["badge", "push"] },
  { key: "refund_overdue", label: "Refund older than 4 days", group: "Money", area: "refunds_payouts", defaults: ["badge", "email"] },
  { key: "payout_failed", label: "A refund payout fails", group: "Money", area: "refunds_payouts", defaults: ["badge", "email", "push"] },
  { key: "float_cover", label: "Float cover below minimum", group: "Money", area: "ledger_finance", defaults: ["email", "sms"] },
  { key: "recon_unmatched", label: "Statement lines left unmatched", group: "Money", area: "ledger_finance", defaults: ["badge"] },
  { key: "mentioned", label: "Someone mentions you in a note", group: "You", defaults: ["badge", "email"] },
  { key: "new_sign_in", label: "New sign-in to your account", hint: "Security - always emailed", group: "You", defaults: ["email", "push"], locked: ["email"] },
];

export const CHANNELS: { key: AlertChannel; label: string }[] = [
  { key: "badge", label: "Dashboard" },
  { key: "email", label: "Email" },
  { key: "push", label: "Push" },
  { key: "sms", label: "SMS" },
];

export function visibleAlerts(canView: (area: PermissionArea) => boolean): AlertDef[] {
  return ALERTS.filter((a) => !a.area || canView(a.area));
}

export function defaultPrefs(hasAppDevice: boolean, hasPhone: boolean): MyNotificationPrefs {
  const alerts: MyNotificationPrefs["alerts"] = {};
  for (const a of ALERTS) alerts[a.key] = Object.fromEntries(a.defaults.map((c) => [c, true]));
  return {
    channels: { email: true, push: hasAppDevice, sms: hasPhone },
    alerts,
    digest: { enabled: true, time: "07:00", days: "weekdays" },
    quiet_hours: { enabled: true, start: "21:00", end: "07:00" },
  };
}

export function isOn(prefs: MyNotificationPrefs, alert: AlertDef, channel: AlertChannel): boolean {
  if (alert.locked?.includes(channel)) return true;
  return Boolean(prefs.alerts[alert.key]?.[channel]);
}

/** Toggle one cell; locked cells don't change. */
export function setCell(prefs: MyNotificationPrefs, alert: AlertDef, channel: AlertChannel, on: boolean): MyNotificationPrefs {
  if (alert.locked?.includes(channel)) return prefs;
  return { ...prefs, alerts: { ...prefs.alerts, [alert.key]: { ...prefs.alerts[alert.key], [channel]: on } } };
}

/** A channel's column is usable when the master switch is on (the dashboard badge has none). */
export function channelEnabled(prefs: MyNotificationPrefs, channel: AlertChannel): boolean {
  return channel === "badge" ? true : prefs.channels[channel];
}
