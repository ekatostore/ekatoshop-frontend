import type { SettingsGroupName } from "../types";

/**
 * Every setting the Settings tabs (wireframes 40–41) read or write, with the
 * default the UI shows when the backend has no value yet. This list is the
 * contract in docs/API-GAPS-SETTINGS-ADMIN.md - keys the backend's
 * `platform/settings/schema/` doesn't know yet are flagged on each tab.
 */
export type SettingType = "int" | "number" | "bool" | "string" | "choice" | "object";

export interface SettingKey {
  group: SettingsGroupName;
  key: string;
  type: SettingType;
  default: unknown;
  choices?: readonly { value: string; label: string }[];
}

const roleChoices = [
  { value: "ops_manager", label: "Ops manager and above" },
  { value: "owner", label: "Owner only" },
] as const;

const staffAlertChoices = [
  { value: "email_badge:owner,ops", label: "Email + dashboard badge → Owner, Ops" },
  { value: "badge:ops", label: "Dashboard badge → Ops" },
  { value: "email:finance,owner", label: "Email → Finance, Owner" },
  { value: "email:owner,finance", label: "Email → Owner, Finance" },
  { value: "email_badge:all", label: "Email + dashboard badge → everyone" },
  { value: "off", label: "Off" },
] as const;

export const SETTING_KEYS: SettingKey[] = [
  // ── Campaigns ──
  { group: "campaign", key: "default_window_days", type: "int", default: 14 },
  { group: "campaign", key: "min_window_days", type: "int", default: 7 },
  { group: "campaign", key: "max_units_per_buyer", type: "int", default: 5 },
  {
    group: "campaign",
    key: "moq_suggestion",
    type: "choice",
    default: "supplier_min_plus_10",
    choices: [
      { value: "supplier_min", label: "Supplier minimum" },
      { value: "supplier_min_plus_10", label: "From supplier minimum + 10%" },
      { value: "supplier_min_plus_20", label: "From supplier minimum + 20%" },
      { value: "manual", label: "No suggestion" },
    ],
  },
  { group: "campaign", key: "default_tier_count", type: "choice", default: "3", choices: [{ value: "2", label: "2 tiers" }, { value: "3", label: "3 tiers" }, { value: "4", label: "4 tiers" }] },
  { group: "campaign", key: "auto_extend_enabled", type: "bool", default: true },
  { group: "campaign", key: "auto_extend_threshold_pct", type: "int", default: 90 },
  { group: "campaign", key: "extension_hours", type: "int", default: 48 },
  { group: "campaign", key: "max_extensions", type: "int", default: 1 },
  { group: "campaign", key: "manual_extension_min_role", type: "choice", default: "ops_manager", choices: roleChoices },
  { group: "campaign", key: "keep_selling_after_moq", type: "bool", default: true },
  { group: "campaign", key: "auto_relaunch_failed", type: "bool", default: false },
  { group: "campaign", key: "publish_min_role", type: "choice", default: "ops_manager", choices: roleChoices },
  {
    group: "campaign",
    key: "landed_cost_required_to_publish",
    type: "choice",
    default: "block",
    choices: [
      { value: "block", label: "Yes - block publish without it" },
      { value: "warn", label: "No - warn only" },
    ],
  },
  { group: "campaign", key: "thin_margin_warning_enabled", type: "bool", default: true },
  { group: "campaign", key: "thin_margin_pct", type: "number", default: 8 },

  // ── Refunds ──
  { group: "refund", key: "sla_working_days", type: "int", default: 5 },
  {
    group: "refund",
    key: "free_cancellation",
    type: "choice",
    default: "until_target",
    choices: [
      { value: "until_target", label: "Until the target is reached" },
      { value: "until_24h_before_deadline", label: "Until 24h before the deadline" },
      { value: "never", label: "Never - orders are final" },
    ],
  },
  {
    group: "refund",
    key: "auto_cancel_at_deadline",
    type: "choice",
    default: "cancel_and_refund",
    choices: [
      { value: "cancel_and_refund", label: "Yes - cancel and queue refunds" },
      { value: "queue_for_review", label: "No - send to the failed queue" },
    ],
  },
  {
    group: "refund",
    key: "destination",
    type: "choice",
    default: "original_only",
    choices: [
      { value: "original_only", label: "Original payment method only" },
      { value: "original_or_wallet", label: "Original method or wallet" },
    ],
  },
  { group: "refund", key: "policy_text", type: "string", default: "" },
  { group: "refund", key: "policy_text_i18n", type: "object", default: {} },
  {
    group: "refund",
    key: "payout_batching",
    type: "choice",
    default: "daily_0900",
    choices: [
      { value: "daily_0900", label: "Daily at 09:00 GMT" },
      { value: "twice_daily", label: "Twice daily (09:00, 15:00)" },
      { value: "manual", label: "Manual only" },
    ],
  },
  { group: "refund", key: "payout_retry_attempts", type: "int", default: 2 },
  { group: "refund", key: "payout_retry_hours", type: "int", default: 24 },
  // Fast refunds: sent within moments up to this amount; larger ones (or a risk rule) wait for approval.
  { group: "refund", key: "instant_limit", type: "int", default: 2000 },
  // Two-person rule: recorded payments and refunds at or above this wait for a second staff member.
  { group: "refund", key: "second_approval_from", type: "int", default: 10000 },
  { group: "refund", key: "review_after_refunds", type: "int", default: 3 },
  { group: "refund", key: "low_balance_alert", type: "int", default: 5000 },
  {
    group: "refund",
    key: "approval_role",
    type: "choice",
    default: "owner_or_finance",
    choices: [
      { value: "owner_or_finance", label: "Owner or Finance" },
      { value: "owner", label: "Owner only" },
    ],
  },
  { group: "refund", key: "escalate_enabled", type: "bool", default: true },
  { group: "refund", key: "escalate_after_days", type: "int", default: 4 },
  { group: "refund", key: "offer_store_credit", type: "bool", default: true },
  { group: "refund", key: "allow_partial", type: "bool", default: false },
  { group: "refund", key: "damage_window_hours", type: "int", default: 48 },
  {
    group: "refund",
    key: "damage_default_resolution",
    type: "choice",
    default: "replacement_next_container",
    choices: [
      { value: "replacement_next_container", label: "Replacement in the next container" },
      { value: "refund", label: "Refund to original method" },
      { value: "store_credit", label: "Store credit" },
    ],
  },

  // ── Money ──
  { group: "money", key: "display_currency", type: "choice", default: "GHS", choices: [{ value: "GHS", label: "GHS (₵) · Ghana cedi" }] },
  { group: "money", key: "supplier_currency", type: "choice", default: "CNY", choices: [{ value: "CNY", label: "CNY (¥)" }, { value: "USD", label: "USD ($)" }] },
  {
    group: "money",
    key: "rounding",
    type: "choice",
    default: "nearest_10_tiers",
    choices: [
      { value: "none", label: "No rounding" },
      { value: "nearest_1", label: "Nearest ₵1" },
      { value: "nearest_10_tiers", label: "Nearest ₵10 on tier prices" },
      { value: "nearest_50_tiers", label: "Nearest ₵50 on tier prices" },
    ],
  },
  { group: "money", key: "fx_source", type: "choice", default: "bog_daily", choices: [{ value: "bog_daily", label: "Bank of Ghana daily" }, { value: "manual", label: "Manual entry" }] },
  { group: "money", key: "fx_buffer_pct", type: "number", default: 2 },
  { group: "money", key: "fx_recheck_enabled", type: "bool", default: true },
  { group: "money", key: "fx_recheck_threshold_pct", type: "number", default: 3 },
  { group: "money", key: "bank_transfer_hold_enabled", type: "bool", default: true },
  { group: "money", key: "bank_transfer_hold_hours", type: "int", default: 2 },
  { group: "money", key: "held_account", type: "string", default: "" },
  { group: "money", key: "min_float_cover", type: "number", default: 1.05 },
  // Delivery = item size x zone (delivery-pricing.tsx); null = the built-in defaults.
  { group: "money", key: "delivery_zones", type: "object", default: null },
  { group: "money", key: "delivery_rates", type: "object", default: null },
  { group: "money", key: "delivery_extra_unit", type: "object", default: null },
  { group: "money", key: "pickup", type: "object", default: null },
  {
    group: "money",
    key: "free_delivery_over",
    type: "choice",
    default: "never",
    choices: [
      { value: "never", label: "Never" },
      { value: "1000", label: "Orders over ₵1,000" },
      { value: "2500", label: "Orders over ₵2,500" },
      { value: "5000", label: "Orders over ₵5,000" },
    ],
  },
  { group: "money", key: "warehouse_pickup_enabled", type: "bool", default: false },

  // ── Tax & duty ──
  { group: "tax", key: "vat_pct", type: "number", default: 15 },
  { group: "tax", key: "vat_display", type: "choice", default: "included", choices: [{ value: "included", label: "Included in the price" }, { value: "added", label: "Added at checkout" }] },
  { group: "tax", key: "nhil_pct", type: "number", default: 2.5 },
  { group: "tax", key: "getfund_pct", type: "number", default: 2.5 },
  { group: "tax", key: "tin", type: "string", default: "" },
  { group: "tax", key: "receipt_format", type: "choice", default: "vat_invoice", choices: [{ value: "vat_invoice", label: "VAT invoice (GRA compliant)" }, { value: "simple", label: "Simple receipt" }] },
  { group: "tax", key: "clearing_agent_fee", type: "number", default: 950 },
  { group: "tax", key: "port_handling_fee", type: "number", default: 420 },
  {
    group: "tax",
    key: "freight_allocation",
    type: "choice",
    default: "per_unit_volume",
    choices: [
      { value: "per_unit_volume", label: "Per unit, by volume" },
      { value: "per_unit_weight", label: "Per unit, by weight" },
      { value: "per_unit_value", label: "Per unit, by value" },
    ],
  },
  { group: "tax", key: "include_import_costs_in_price", type: "bool", default: true },
  { group: "tax", key: "recalc_landed_on_actuals", type: "bool", default: true },

  // ── Notifications ──
  { group: "notifications", key: "quiet_hours_start", type: "string", default: "21:00" },
  // Sign-in codes by SMS: GH goes through Sailup, other countries through Twilio.
  { group: "notifications", key: "otp_allowed_countries", type: "string", default: "GH" },
  { group: "notifications", key: "email_code_countries", type: "string", default: "" },
  { group: "notifications", key: "otp_per_number_hour", type: "int", default: 5 },
  { group: "notifications", key: "otp_per_number_day", type: "int", default: 10 },
  { group: "notifications", key: "otp_per_ip_hour", type: "int", default: 20 },
  { group: "notifications", key: "quiet_hours_end", type: "string", default: "07:00" },
  { group: "notifications", key: "max_marketing_per_week", type: "int", default: 2 },
  {
    group: "notifications",
    key: "opt_out_policy",
    type: "choice",
    default: "always_except_money",
    choices: [
      { value: "always_except_money", label: "Always, except money events" },
      { value: "always", label: "Always" },
    ],
  },
  { group: "notifications", key: "batch_shipment_updates", type: "bool", default: true },
  { group: "notifications", key: "buyer_channel_choice", type: "bool", default: true },
  { group: "notifications", key: "staff_alert_target_reached", type: "choice", default: "email_badge:owner,ops", choices: staffAlertChoices },
  { group: "notifications", key: "staff_alert_refund_overdue", type: "choice", default: "email:finance,owner", choices: staffAlertChoices },
  { group: "notifications", key: "staff_alert_po_overdue", type: "choice", default: "badge:ops", choices: staffAlertChoices },
  { group: "notifications", key: "staff_alert_float_cover", type: "choice", default: "email:owner,finance", choices: staffAlertChoices },
  { group: "notifications", key: "daily_digest_enabled", type: "bool", default: true },
  { group: "notifications", key: "daily_digest_time", type: "string", default: "07:00" },
];

export function settingKey(group: SettingsGroupName, key: string): SettingKey | undefined {
  return SETTING_KEYS.find((k) => k.group === group && k.key === key);
}

export function keysFor(group: SettingsGroupName): SettingKey[] {
  return SETTING_KEYS.filter((k) => k.group === group);
}

/** Keys the UI binds to that the backend schema doesn't list (or all, if the schema is unavailable). */
export function unknownKeys(group: SettingsGroupName, schemaKeys: Set<string> | null): string[] {
  if (!schemaKeys) return [];
  return keysFor(group)
    .map((k) => k.key)
    .filter((k) => !schemaKeys.has(`${group}.${k}`) && !schemaKeys.has(k));
}

/** Coerce a raw payload value to the key's type, falling back to the default. */
export function coerce(def: SettingKey, raw: unknown): unknown {
  if (raw === undefined || raw === null) return def.default;
  switch (def.type) {
    case "int": {
      const n = typeof raw === "number" ? raw : Number.parseInt(String(raw), 10);
      return Number.isFinite(n) ? Math.round(n) : def.default;
    }
    case "number": {
      const n = typeof raw === "number" ? raw : Number(String(raw));
      return Number.isFinite(n) ? n : def.default;
    }
    case "bool":
      return typeof raw === "boolean" ? raw : raw === "true" || raw === 1 || raw === "1";
    case "choice":
      return String(raw);
    case "object":
      return typeof raw === "object" ? raw : def.default;
    default:
      return String(raw);
  }
}

/** Only keys whose value differs from what's saved - the PUT is a partial merge. */
export function changedKeys(saved: Record<string, unknown>, draft: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(draft)) {
    if (JSON.stringify(saved[k]) !== JSON.stringify(v)) out[k] = v;
  }
  return out;
}
