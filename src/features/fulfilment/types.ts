import type { Paginated } from "@/features/shop/types";

export type { Paginated };

export type POStage =
  | "issued"
  | "deposit_sent"
  | "deposit_confirmed"
  | "in_production"
  | "shipped"
  | "received";

export type ShipmentStage =
  | "dispatched"
  | "in_transit"
  | "customs"
  | "warehouse"
  | "out_for_delivery"
  | "delivered";

export type ShipMode = "sea" | "air";
/** How a supplier was paid - the API's `method` codes. */
export type SupplierPaymentMethod = "" | "bank_wire" | "alipay" | "wechat" | "cash" | "other";

export type SupplierPaymentKind = "deposit" | "balance";

export interface POLine {
  id: string;
  product: string | null;
  product_title?: string;
  product_sku?: string;
  description?: string;
  unit_cost_cny: string;
  quantity: number;
  amount_cny: string;
}

export interface SupplierPayment {
  id: string;
  kind: SupplierPaymentKind;
  amount: string;
  /** Requested: the CNY actually wired, and how. */
  amount_cny?: string | null;
  method?: string | null;
  currency?: string;
  bank_ref?: string;
  wire_confirmation_url?: string;
  confirmed_by?: string;
  paid_at: string;
  created_at: string;
}

export interface PurchaseOrder {
  id: string;
  code: string;
  supplier: string;
  supplier_name?: string;
  campaign: string | null;
  campaign_code?: string;
  campaign_title?: string;
  stage: POStage;
  units: number;
  total_cny: string | null;
  total_ghs: string | null;
  deposit_pct?: string;
  payment_terms?: string;
  incoterm?: string;
  required_ship_date: string | null;
  eta: string | null;
  issued_at: string;
  lines: POLine[];
  payments: SupplierPayment[];
  created_at: string;

  /* ── Requested from the backend (see docs/API-GAPS-FINANCE.md) ── */
  /** Shipment carrying this PO - "Shipped · BL-77213". */
  shipment_id?: string | null;
  shipment_code?: string | null;
  /** When the PO reached `received`. */
  received_at?: string | null;
  /** When the deposit was sent / confirmed. */
  deposit_sent_at?: string | null;
  deposit_confirmed_at?: string | null;
  /** Deposit amount due in CNY (total × deposit %). */
  deposit_due_cny?: number | string | null;
}

export interface ShipmentLine {
  id: string;
  purchase_order: string;
  po_code?: string;
  campaign: string | null;
  campaign_code?: string;
  campaign_title?: string;
  units: number;
  units_received: number | null;
  discrepancy_note?: string;
}

export interface ShipmentEvent {
  id: string;
  from_stage?: string;
  to_stage: string;
  stage_date: string;
  new_eta?: string;
  affected_order_count?: number;
  notified_count?: number;
  actor: string | null;
  note?: string;
  created_at: string;
}

export interface Shipment {
  id: string;
  code: string;
  mode: ShipMode;
  route_origin?: string;
  route_destination?: string;
  /* ── Requested from the backend ── */
  supplier_name?: string | null;
  /** Receiving warehouse, e.g. "Spintex". */
  warehouse_location?: string | null;
  /** Orders on this shipment already delivered - "Delivered 118/120". */
  delivered_order_count?: number | null;
  current_stage?: ShipmentStage;
  units?: number;
  order_count?: number;
  eta: string | null;
  exception_flag?: boolean;
  exception_note?: string;
  lines: ShipmentLine[];
  events: ShipmentEvent[];
  created_at: string;
}

export interface POListQuery {
  page?: number;
  search?: string;
  stage?: POStage;
  supplier?: string;
  campaign?: string;
}

export interface ShipmentListQuery {
  page?: number;
  search?: string;
  mode?: ShipMode;
  current_stage?: ShipmentStage;
  exception_flag?: boolean;
}
