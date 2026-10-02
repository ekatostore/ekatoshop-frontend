import type { Paginated } from "@/features/shop/types";

export type { Paginated };

export type SettingsGroupName = "campaign" | "refund" | "money" | "tax" | "notifications";
export type Settings = Record<SettingsGroupName, Record<string, unknown>>;

export type PermLevel = "none" | "view" | "edit";
export const RBAC_AREAS = [
  { key: "campaigns", label: "Campaigns" },
  { key: "shipments", label: "Fulfilment" },
  { key: "orders_customers", label: "Orders & customers" },
  { key: "refunds_payouts", label: "Refunds & payouts" },
  { key: "ledger_finance", label: "Ledger & finance" },
  { key: "messaging", label: "Messaging" },
  { key: "settings_admin", label: "Settings & admin" },
] as const;

export interface Role {
  id: string;
  name: string;
  description?: string;
  is_system?: boolean;
  permissions: Record<string, string>;
}

export type NotifChannel = "sms" | "push" | "whatsapp" | "email";

export interface ChannelConfig {
  id: string;
  channel: NotifChannel;
  provider?: string;
  cost?: string;
  is_active?: boolean;
  use_for?: string;
  /** Requested: restrict an active channel, e.g. "receipts_only" for email. */
  mode?: "all" | "receipts_only" | null;
  /** A real provider is set up; an unconnected channel can't be switched on. */
  connected?: boolean;
}

export interface AuditLog {
  id: string;
  occurred_at: string;
  /** Staff user id; null = System (jobs, webhooks). */
  actor: string | null;
  actor_name: string | null;
  /** Machine code, e.g. `po.issue`. Vocabulary not documented yet (gap A3). */
  action: string;
  target_type?: string;
  target_id?: string | null;
  target_ref?: string;
  metadata?: unknown;
  /** Proposed (gap A3): the sentence to show, rendered server-side. */
  summary?: string | null;
  /** Proposed (gap A3): `good` = money released, `bad` = failure. */
  tone?: AuditTone | null;
}

export type AuditTone = "good" | "bad" | "neutral";

export interface AuditQuery {
  page?: number;
  search?: string;
  /** Staff user id, or `system` (proposed, gap A4) for actor = null. */
  actor?: string;
  action?: string;
  target_type?: string;
}

/** An option for the Actor filter. */
export interface AuditActor {
  id: string;
  name: string;
}

export interface ExportJob {
  id: string;
  type: string;
  status?: string;
  row_count?: number;
  includes_pii?: boolean;
  created_at: string;
}

export interface CampaignFunnel {
  by_status: Record<string, number>;
  success_rate: number | null;
}

export interface OperationsSummary {
  orders_by_status: Record<string, number>;
  open_refunds: number;
  shipments_in_transit: number;
}

export type SettingFieldType = "boolean" | "integer" | "number" | "string" | "choice";

export interface SettingFieldSchema {
  key: string;
  type: SettingFieldType;
  label: string;
  default: unknown;
  value: unknown;
  help?: string;
  unit?: string;
  choices?: string[];
  min?: number;
  max?: number;
  step?: number;
}

export interface SettingGroupSchema {
  group: string;
  label: string;
  fields: SettingFieldSchema[];
}
