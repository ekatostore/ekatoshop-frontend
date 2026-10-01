import "server-only";

import { isApiError } from "@/lib/api/errors";
import { rawServerJson } from "@/lib/api/raw-server";
import type { Paginated } from "@/features/shop/types";

import { normalizeMessage, refCode, refId, type ChatMessage, type Ref, type TicketStatus } from "./support-view";

/** Support reads. Optional fields (H5/H6) fill in as the backend adds them. */

export interface Ticket {
  id: string;
  subject: string;
  status: TicketStatus;
  order: string | null;
  order_code?: string | null;
  campaign_title?: string | null;
  last_message?: { preview: string; author_type: string; at: string } | null;
  unread_count?: number;
  created_at: string;
}

export interface TicketDetail extends Ticket {
  messages: ChatMessage[];
  context?: { order_code: string; campaign_title: string } | null;
  agent?: { first_name: string; online: boolean } | null;
}

type RawTicket = Omit<TicketDetail, "messages" | "order"> & { order?: Ref; messages?: Array<Parameters<typeof normalizeMessage>[0]> };

/** The API may send `order` as an id or an object - keep the id, lift its code. */
const withOrder = <T extends { order?: Ref; order_code?: string | null }>(t: T) => ({ ...t, order: refId(t.order), order_code: t.order_code ?? refCode(t.order) });

export async function fetchTickets(): Promise<Ticket[]> {
  try {
    const d = await rawServerJson<Paginated<RawTicket> | RawTicket[]>("customer", "/api/v1/shop/support/");
    const list = Array.isArray(d) ? d : d.results;
    return list
      .map((t) => {
        const { messages, ...rest } = withOrder(t);
        const last = messages?.[messages.length - 1];
        return { ...rest, last_message: rest.last_message ?? (last ? { preview: last.body ?? "", author_type: String(last.author_type ?? ""), at: last.created_at } : null) };
      })
      .sort((a, b) => Date.parse(b.last_message?.at ?? b.created_at) - Date.parse(a.last_message?.at ?? a.created_at));
  } catch {
    return [];
  }
}

export async function fetchTicket(id: string): Promise<TicketDetail | null> {
  try {
    const t = await rawServerJson<RawTicket>("customer", `/api/v1/shop/support/${encodeURIComponent(id)}/`);
    return { ...withOrder(t), messages: (t.messages ?? []).map(normalizeMessage) };
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null;
    throw e;
  }
}
