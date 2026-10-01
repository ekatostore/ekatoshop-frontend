import type { PillTone } from "@/styles/tokens";

/** Result groups the console search box covers, in display order. */
export type SearchGroup =
  | "customers"
  | "orders"
  | "transactions"
  | "campaigns"
  | "products"
  | "suppliers"
  | "purchase_orders"
  | "shipments";

export interface SearchHit {
  id: string;
  /** Mono lead - order code, MoMo reference, SKU, waybill. */
  code?: string;
  title: string;
  /** Mono sub-line: "024 551 7788 · 9 orders · ₵8,580 held". */
  subtitle?: string;
  /** Customer hits: profile photo (initials when absent). */
  avatar_url?: string | null;
  /** Status pill text and tone ("Awaiting MOQ", warn). */
  status?: string;
  status_tone?: PillTone;
  /** Right-aligned figure ("+8,580"), tinted by `meta_tone`. */
  meta?: string;
  meta_tone?: "good" | "bad" | "neutral";
  href: string;
}

export interface SearchResults {
  groups: { group: SearchGroup; label: string; total: number; hits: SearchHit[] }[];
  took_ms?: number;
}

export const GROUP_LABELS: Record<SearchGroup, string> = {
  customers: "Customers",
  orders: "Orders",
  transactions: "Transactions",
  campaigns: "Campaigns",
  products: "Products",
  suppliers: "Suppliers",
  purchase_orders: "Purchase orders",
  shipments: "Shipments",
};

export const GROUP_ORDER: SearchGroup[] = [
  "customers",
  "orders",
  "transactions",
  "campaigns",
  "products",
  "suppliers",
  "purchase_orders",
  "shipments",
];
