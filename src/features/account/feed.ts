import { dayMonth } from "@/features/shop/campaign-math";

/**
 * The buyer's update feed (designs: notifications desktop + mobile). Prefers
 * the proposed feed items (docs/API-GAPS-ACCOUNT-ORDERS.md A1); until then it
 * builds the same feed from delivery-log rows: failed/skipped sends dropped,
 * one update sent on several channels merged, kind inferred from the text.
 */

export type FeedKind =
  | "moq_reached"
  | "units_left"
  | "closing_soon"
  | "shipment_update"
  | "delivered"
  | "refund_queued"
  | "refund_completed"
  | "campaign_failed"
  | "new_campaign"
  | "price_drop"
  | "cancel_too_late"
  | "support_reply"
  | "account";
export type FeedCategory = "orders" | "campaigns" | "refunds" | "account";

export interface FeedItem {
  id: string;
  kind: FeedKind;
  category: FeedCategory;
  title: string;
  body: string;
  created_at: string;
  /** null = unread; undefined = the backend doesn't track reads yet (shown as read). */
  read_at: string | null | undefined;
  link: FeedLink | null;
}

/** What an update is about - `ticket` is a support conversation. */
export type FeedLink = { type: "order" | "campaign" | "refund" | "ticket"; id: string };

export interface RawNotification {
  id: string;
  kind?: string | null;
  category?: string | null;
  title?: string | null;
  subject?: string | null;
  body?: string | null;
  status?: string | null;
  channel?: string | null;
  created_at: string;
  sent_at?: string | null;
  read_at?: string | null;
  link?: FeedLink | null;
}

export const FEED_FILTERS: Array<{ key: "all" | Exclude<FeedCategory, "account">; label: string }> = [
  { key: "all", label: "All" },
  { key: "orders", label: "My orders" },
  { key: "campaigns", label: "Campaigns" },
  { key: "refunds", label: "Refunds" },
];

/** Dot colour per kind (green target reached, amber closing, blue shipping, red refund, grey new). */
export const DOT: Record<FeedKind, string> = {
  moq_reached: "bg-signal-good",
  delivered: "bg-signal-good",
  units_left: "bg-signal-warn",
  closing_soon: "bg-signal-warn",
  shipment_update: "bg-accent",
  refund_queued: "bg-signal-bad",
  refund_completed: "bg-signal-bad",
  campaign_failed: "bg-signal-bad",
  new_campaign: "bg-muted/60",
  price_drop: "bg-signal-good",
  cancel_too_late: "bg-signal-warn",
  support_reply: "bg-accent",
  account: "bg-muted/60",
};

const KINDS = new Set<FeedKind>(Object.keys(DOT) as FeedKind[]);

export function categoryOf(kind: FeedKind): FeedCategory {
  if (kind === "refund_queued" || kind === "refund_completed" || kind === "campaign_failed") return "refunds";
  if (kind === "units_left" || kind === "closing_soon" || kind === "new_campaign" || kind === "price_drop") return "campaigns";
  if (kind === "account" || kind === "support_reply") return "account";
  return "orders";
}

/** Best guess from the words, for delivery-log rows that carry no kind. */
export function inferKind(text: string): FeedKind {
  const t = text.toLowerCase();
  if (/refund|didn.t fill|didn.t reach|missed (the )?moq|money back/.test(t)) return /refunded|sent|completed/.test(t) && !/refunding|on the way|pending/.test(t) ? "refund_completed" : "refund_queued";
  if (/target reached|moq reached|target met|is ordered|supplier order/.test(t)) return "moq_reached";
  if (/units? left|units? to go|over the line/.test(t)) return "units_left";
  if (/clos(es|ing)/.test(t)) return "closing_soon";
  if (/delivered/.test(t)) return "delivered";
  if (/customs|shipped|container|vessel|tema|warehouse|out for delivery|dispatch/.test(t)) return "shipment_update";
  if (/new group|new campaign|now live/.test(t)) return "new_campaign";
  return "account";
}

const firstSentence = (s: string) => (s.split(/(?<=[.!?])\s/)[0] ?? s).trim();

export function toFeed(rows: RawNotification[]): FeedItem[] {
  const items: FeedItem[] = [];
  const seen = new Map<string, number>();
  const sorted = [...rows].sort((a, b) => Date.parse(b.sent_at ?? b.created_at) - Date.parse(a.sent_at ?? a.created_at));
  for (const r of sorted) {
    if (r.status === "failed" || r.status === "skipped") continue;
    const body = (r.body ?? "").trim();
    const title = (r.title ?? r.subject ?? "").trim() || firstSentence(body) || "Update";
    const at = r.sent_at ?? r.created_at;
    const native = r.kind && KINDS.has(r.kind as FeedKind) ? (r.kind as FeedKind) : null;
    // One event sent by SMS and WhatsApp arrives as two log rows - keep one.
    if (!native) {
      const key = `${title}|${body}`.toLowerCase();
      const prev = seen.get(key);
      if (prev !== undefined && Math.abs(prev - Date.parse(at)) < 30 * 60_000) continue;
      seen.set(key, Date.parse(at));
    }
    const kind = native ?? inferKind(`${title} ${body}`);
    const category = r.category && ["orders", "campaigns", "refunds", "account"].includes(r.category) ? (r.category as FeedCategory) : categoryOf(kind);
    items.push({ id: r.id, kind, category, title, body: body === title ? "" : body, created_at: at, read_at: r.read_at, link: r.link ?? null });
  }
  return items;
}

/**
 * Where tapping an update goes: the exact conversation, order, campaign or
 * refund it's about. Refunds have no page of their own, so the link lands on
 * that refund's row in the list (highlighted via its #refund-<id> anchor).
 * Without a link, support replies open the support hub and refund updates the
 * refunds list; anything else isn't clickable.
 */
export function feedHref(item: Pick<FeedItem, "kind" | "link">): string | null {
  const l = item.link;
  if (l?.id) {
    const id = encodeURIComponent(l.id);
    if (l.type === "ticket") return `/support/${id}`;
    if (l.type === "order") return `/orders/${id}`;
    if (l.type === "campaign") return `/campaigns/${id}`;
    if (l.type === "refund") return `/account/refunds#refund-${id}`;
  }
  if (item.kind === "support_reply") return "/support";
  if (item.kind === "refund_queued" || item.kind === "refund_completed") return "/account/refunds";
  return null;
}

export function filterFeed(items: FeedItem[], key: string): FeedItem[] {
  return key === "all" || !key ? items : items.filter((i) => i.category === key);
}

/** "2h ago", "yesterday", "8 Sep". */
export function ago(iso: string, now: Date): string {
  const mins = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)}h ago`;
  if (mins < 48 * 60) return "yesterday";
  return dayMonth(iso);
}
