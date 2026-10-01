/** Ops view of buyers' product requests, grouped by what they asked for. */
export type DemandStatus = "open" | "gauging" | "no_supplier" | "seeded" | "closed";
export type DemandTab = "active" | DemandStatus | "all";

export interface DemandRow {
  id: string;
  product_text: string;
  status: DemandStatus;
  status_label: string;
  /** Requests in the group (one per ask). */
  people: number;
  customers: number;
  total_quantity: number;
  price: { avg: string | null; min: string | null; max: string | null; count: number };
  photos: string[];
  link: string | null;
  /** How different buyers worded it. */
  variants: string[];
  first_at: string;
  last_at: string;
  expires_at: string | null;
  campaign: { id: string; code: string; title: string; status: string } | null;
}

export interface DemandRequest {
  id: string;
  product_text: string;
  is_head: boolean;
  /** `phone` is null for staff without customer access. */
  customer: { id: string; name: string; phone: string | null; avatar_url: string | null };
  willing_price: string | null;
  quantity: number | null;
  link: string | null;
  photo_url: string | null;
  created_at: string;
}

export interface DemandGroup extends DemandRow {
  requests: DemandRequest[];
}

export type DemandCounts = Record<DemandStatus | "active", number>;

export const DEMAND_TABS: { value: DemandTab; label: string }[] = [
  { value: "active", label: "Needs a decision" },
  { value: "open", label: "New" },
  { value: "gauging", label: "Gauging" },
  { value: "no_supplier", label: "No supplier" },
  { value: "seeded", label: "Campaign open" },
  { value: "closed", label: "Closed" },
];

export const STATUS_TONE: Record<DemandStatus, "info" | "warn" | "bad" | "good" | "neutral"> = {
  open: "info",
  gauging: "warn",
  no_supplier: "bad",
  seeded: "good",
  closed: "neutral",
};

/** Staff choose these; "Campaign open" is set by linking a campaign. */
export const STATUS_CHOICES: { value: Exclude<DemandStatus, "seeded">; label: string }[] = [
  { value: "open", label: "New" },
  { value: "gauging", label: "Gauging demand" },
  { value: "no_supplier", label: "No supplier yet" },
  { value: "closed", label: "Closed" },
];

export function parseTab(v: string | undefined): DemandTab {
  return (["active", "open", "gauging", "no_supplier", "seeded", "closed", "all"] as const).find((t) => t === v) ?? "active";
}
