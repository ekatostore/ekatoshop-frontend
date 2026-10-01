import { dayMonth } from "@/features/shop/campaign-math";

/**
 * Pure rules behind help & support: ticket pills, "are we open", phone
 * formatting, chat message merging (live + optimistic), day separators and
 * help search. All times are Ghana time (UTC, no DST).
 */

export type TicketStatus = "open" | "pending" | "resolved";

/** A related record the API may send as an id string or as an object ({id, code, …}). */
export type Ref = string | { id?: string | null; code?: string | null; order_code?: string | null; refund_code?: string | null; campaign_title?: string | null } | null | undefined;

export function refId(v: Ref): string | null {
  if (!v) return null;
  if (typeof v === "string") return v;
  return typeof v.id === "string" && v.id ? v.id : null;
}

export function refCode(v: Ref): string | null {
  if (!v || typeof v === "string") return null;
  return v.code ?? v.order_code ?? v.refund_code ?? null;
}
export type PillTone = "info" | "warn" | "good";

export function ticketPill(status: TicketStatus | string): { label: string; tone: PillTone } {
  if (status === "resolved") return { label: "Resolved", tone: "good" };
  if (status === "pending") return { label: "Waiting for you", tone: "warn" };
  return { label: "Open", tone: "info" };
}

/** "233302901188" → "030 290 1188"; other lengths are returned grouped as best we can. */
export function phoneDisplay(digits: string): string {
  const d = digits.replace(/\D/g, "");
  const local = d.startsWith("233") && d.length === 12 ? `0${d.slice(3)}` : d;
  return local.length === 10 ? `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}` : local;
}

export interface SupportHours {
  days: number[];
  open: string;
  close: string;
}

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** "08:00" → "8am", "19:30" → "7:30pm". */
export function clockLabel(hhmm: string): string {
  const mins = toMinutes(hhmm);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${String(m).padStart(2, "0")}` : ""}${suffix}`;
}

export const hoursLabel = (h: SupportHours) => `${clockLabel(h.open)}–${clockLabel(h.close)}`;

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Whether support is staffed right now, and if not, when it's back. */
export function availability(hours: SupportHours | null, now: Date): { open: boolean; label: string } | null {
  if (!hours) return null;
  const day = now.getUTCDay();
  const mins = now.getUTCHours() * 60 + now.getUTCMinutes();
  const open = toMinutes(hours.open);
  const close = toMinutes(hours.close);
  if (hours.days.includes(day) && mins >= open && mins < close) return { open: true, label: "Online now" };
  for (let add = 0; add < 8; add++) {
    const d = (day + add) % 7;
    if (!hours.days.includes(d)) continue;
    if (add === 0 && mins >= open) continue;
    const when = add === 0 ? "" : add === 1 ? " tomorrow" : ` ${DAY_NAMES[d]}`;
    return { open: false, label: `We’re back${when} at ${clockLabel(hours.open)}` };
  }
  return { open: false, label: "We’re away right now" };
}

/** "Replies within 2 hours, 8am–7pm." - only the parts we actually know. */
export function replyLine(replyWithinMinutes: number | null, hours: SupportHours | null): string | null {
  const within = replyWithinMinutes
    ? replyWithinMinutes < 60
      ? `${replyWithinMinutes} minutes`
      : replyWithinMinutes % 60 === 0
        ? `${replyWithinMinutes / 60} hour${replyWithinMinutes === 60 ? "" : "s"}`
        : `${Math.round(replyWithinMinutes / 6) / 10} hours`
    : null;
  if (within && hours) return `Replies within ${within}, ${hoursLabel(hours)}.`;
  if (within) return `Replies within ${within}.`;
  if (hours) return `Open ${hoursLabel(hours)}.`;
  return null;
}

/* ───────── Chat ───────── */

export interface ChatAction {
  type: string;
  refund_id?: string | null;
  title: string;
  body?: string | null;
  cta: string;
}

export interface ChatAttachment {
  url: string;
  name: string;
  content_type: string;
  size?: number | null;
}

export interface ChatMessage {
  id: string;
  kind: "text" | "event" | "action";
  author_type: "customer" | "staff" | "system";
  author_name?: string | null;
  body: string;
  created_at: string;
  action?: ChatAction | null;
  attachments?: ChatAttachment[];
  client_id?: string | null;
  /** Local only: sent but not yet confirmed / failed to send. */
  pending?: boolean;
  failed?: boolean;
}

type RawMessage = Partial<ChatMessage> & { id: string; body?: string; created_at: string; author_type?: string };

export function normalizeMessage(raw: RawMessage): ChatMessage {
  const kind = raw.kind === "event" || raw.kind === "action" ? raw.kind : "text";
  const author = raw.author_type === "staff" ? "staff" : raw.author_type === "customer" ? "customer" : kind === "event" ? "system" : "staff";
  return {
    id: raw.id,
    kind,
    author_type: author,
    author_name: raw.author_name ?? null,
    body: raw.body ?? "",
    created_at: raw.created_at,
    action: kind === "action" ? (raw.action ?? null) : null,
    attachments: Array.isArray(raw.attachments) ? raw.attachments.filter((a): a is ChatAttachment => Boolean(a && typeof a.url === "string")) : [],
    client_id: raw.client_id ?? null,
  };
}

/**
 * Merge a fresh server list with what's on screen. Confirmed messages come
 * from the server; a local pending/failed message stays until the server
 * returns its twin (same client_id, or - if the API doesn't echo it yet - 
 * the same text from the customer within two minutes).
 */
export function mergeMessages(current: ChatMessage[], server: ChatMessage[]): ChatMessage[] {
  const local = current.filter((m) => m.pending || m.failed);
  const kept = local.filter(
    (l) =>
      !server.some(
        (s) =>
          (l.client_id && s.client_id === l.client_id) ||
          (s.author_type === "customer" && s.body.trim() === l.body.trim() && Math.abs(Date.parse(s.created_at) - Date.parse(l.created_at)) < 120_000),
      ),
  );
  return [...server, ...kept].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}

export type ChatItem = { type: "day"; key: string; label: string } | { type: "msg"; key: string; m: ChatMessage };

const dayKey = (iso: string) => new Date(iso).toISOString().slice(0, 10);

/** Messages with "Today" / "Yesterday" / "14 Sep" separators (Ghana days). */
export function withDays(messages: ChatMessage[], now: Date): ChatItem[] {
  const today = dayKey(now.toISOString());
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000).toISOString());
  const out: ChatItem[] = [];
  let last = "";
  for (const m of messages) {
    const k = dayKey(m.created_at);
    if (k !== last) {
      out.push({ type: "day", key: `day-${k}`, label: k === today ? "Today" : k === yesterday ? "Yesterday" : dayMonth(m.created_at) });
      last = k;
    }
    out.push({ type: "msg", key: m.client_id && m.pending ? m.client_id : m.id, m });
  }
  return out;
}

/* ───────── Help search ───────── */

export interface Searchable {
  title: string;
  keywords?: string[];
  summary?: string;
}

/** Every word must match somewhere; titles weigh most. Returns best first. */
export function searchHelp<T extends Searchable>(items: T[], query: string): T[] {
  const words = query.toLowerCase().split(/[^a-z0-9₵]+/i).filter((w) => w.length > 1);
  if (!words.length) return [];
  const scored = items
    .map((it) => {
      const title = it.title.toLowerCase();
      const keys = (it.keywords ?? []).join(" ").toLowerCase();
      const summary = (it.summary ?? "").toLowerCase();
      let score = 0;
      for (const w of words) {
        const s = (title.includes(w) ? 3 : 0) + (keys.includes(w) ? 2 : 0) + (summary.includes(w) ? 1 : 0);
        if (!s) return { it, score: -1 };
        score += s;
      }
      return { it, score };
    })
    .filter((x) => x.score > 0);
  return scored.sort((a, b) => b.score - a.score).map((x) => x.it);
}
