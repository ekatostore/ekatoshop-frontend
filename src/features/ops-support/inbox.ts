import { normalizeMessage, refCode, refId, type ChatMessage, type Ref } from "@/features/support/support-view";

/**
 * Pure rules for the staff support inbox. Reads the staff thread shape
 * tolerantly: summary fields (customer, last message, unread, waiting since,
 * assignee) are used when the API sends them and derived from messages
 * otherwise.
 */

export type ThreadStatus = "open" | "pending" | "resolved";

export const INBOX_TABS: Array<{ key: ThreadStatus; label: string }> = [
  { key: "open", label: "Open" },
  { key: "pending", label: "Waiting for customer" },
  { key: "resolved", label: "Resolved" },
];

export const TOPIC_LABEL: Record<string, string> = {
  delivery: "Delivery",
  refund: "Refund",
  address: "Address",
  damaged: "Damaged",
  payment: "Payment",
  other: "Other",
  scam: "Scam report",
};

type RawMsg = Parameters<typeof normalizeMessage>[0];

export interface StaffThreadRaw {
  id: string;
  subject: string;
  status: ThreadStatus;
  topic?: string | null;
  customer?: { id?: string | null; full_name?: string | null; name?: string | null; phone?: string | null; avatar_url?: string | null } | string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  order?: Ref;
  order_code?: string | null;
  refund?: Ref;
  refund_code?: string | null;
  last_message?: { preview?: string; body?: string; author_type?: string; at?: string; created_at?: string } | null;
  last_activity_at?: string | null;
  unread_count?: number | null;
  waiting_since?: string | null;
  assigned_to?: { id: string; name?: string | null; full_name?: string | null; avatar_url?: string | null } | null;
  created_at: string;
  messages?: RawMsg[];
}

export interface InboxRow {
  id: string;
  subject: string;
  status: ThreadStatus;
  topic: string | null;
  customer: { id: string | null; name: string | null; phone: string | null; avatarUrl: string | null };
  orderId: string | null;
  orderCode: string | null;
  refundId: string | null;
  refundCode: string | null;
  preview: string;
  previewAuthor: ChatMessage["author_type"] | null;
  lastActivityAt: string;
  unread: number;
  waitingSince: string | null;
  /** undefined: the API has no assignment yet; null: unassigned. */
  assignee: { id: string; name: string; avatarUrl: string | null } | null | undefined;
}

export function toRow(t: StaffThreadRaw): InboxRow {
  const msgs = (t.messages ?? []).map(normalizeMessage);
  const last = msgs[msgs.length - 1];
  const lm = t.last_message;
  const lastAt = lm?.at ?? lm?.created_at ?? last?.created_at ?? null;
  const previewAuthor = (lm?.author_type as ChatMessage["author_type"] | undefined) ?? last?.author_type ?? null;
  // Waiting since: the first customer message after the last staff reply, while open.
  let waiting = t.waiting_since ?? null;
  if (waiting === null && t.status === "open" && msgs.length) {
    for (let i = msgs.length - 1; i >= 0; i--) {
      const m = msgs[i];
      if (!m || m.author_type === "staff") break;
      if (m.author_type === "customer") waiting = m.created_at;
    }
  }
  const c = t.customer && typeof t.customer === "object" ? t.customer : null;
  // `customer` may be an id string or an object.
  const customerId = c ? (c.id ?? null) : typeof t.customer === "string" ? t.customer : null;
  return {
    id: t.id,
    subject: t.subject,
    status: t.status,
    topic: t.topic ?? null,
    customer: { id: customerId, name: c?.full_name ?? c?.name ?? t.customer_name ?? null, phone: c?.phone ?? t.customer_phone ?? null, avatarUrl: c?.avatar_url ?? null },
    orderId: refId(t.order),
    orderCode: t.order_code ?? refCode(t.order),
    refundId: refId(t.refund),
    refundCode: t.refund_code ?? refCode(t.refund),
    preview: (lm?.preview ?? lm?.body ?? last?.body ?? "").replace(/\s+/g, " ").trim(),
    previewAuthor,
    lastActivityAt: t.last_activity_at ?? lastAt ?? t.created_at,
    unread: t.unread_count ?? 0,
    waitingSince: waiting,
    assignee: t.assigned_to === undefined ? undefined : t.assigned_to ? { id: t.assigned_to.id, name: t.assigned_to.name ?? t.assigned_to.full_name ?? "Someone", avatarUrl: t.assigned_to.avatar_url ?? null } : null,
  };
}

/** Latest activity first (in case the API still sorts by creation). */
export const byActivity = (a: InboxRow, b: InboxRow) => Date.parse(b.lastActivityAt) - Date.parse(a.lastActivityAt);

/** "just now", "12m", "2h 5m", "3d". */
export function waitLabel(since: string, now: Date): string {
  const mins = Math.max(0, Math.floor((now.getTime() - Date.parse(since)) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  if (mins < 24 * 60) return `${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ""}`;
  return `${Math.floor(mins / (24 * 60))}d`;
}

/** Against the promised reply time: fine, due soon (75%+), or late. */
export function slaTone(since: string, now: Date, replyWithinMinutes: number | null): "ok" | "due" | "late" {
  if (!replyWithinMinutes) return "ok";
  const mins = (now.getTime() - Date.parse(since)) / 60_000;
  return mins >= replyWithinMinutes ? "late" : mins >= replyWithinMinutes * 0.75 ? "due" : "ok";
}

/** "0245517123" / "+233245517123" → "024 •• •• 123". */
export function maskNational(phone: string): string {
  const d = phone.replace(/\D/g, "");
  const local = d.startsWith("233") && d.length === 12 ? `0${d.slice(3)}` : d;
  return local.length >= 7 ? `${local.slice(0, 3)} •• •• ${local.slice(-3)}` : local;
}

const PROVIDER: Record<string, string> = { mtn: "MTN", vod: "Telecel", atl: "AirtelTigo" };

/** The thread event posted after a failed refund is resolved on the Refunds screen. */
export function refundEventText(resolution: "retry" | "manual_number" | "store_credit", ctx: { amount?: string | null; newNumber?: string | null; provider?: string | null }): string {
  const amount = ctx.amount ? `₵${Number(ctx.amount).toLocaleString("en-GH")}` : "Your refund";
  if (resolution === "store_credit") return `${amount} added to your store credit`;
  if (resolution === "manual_number" && ctx.newNumber) {
    const to = [ctx.provider ? PROVIDER[ctx.provider] ?? ctx.provider : null, maskNational(ctx.newNumber)].filter(Boolean).join(" ");
    return `Payout number updated · refund re-sent to ${to}`;
  }
  return "Refund re-sent";
}
