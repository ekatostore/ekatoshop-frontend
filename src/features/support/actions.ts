"use server";

import { revalidatePath } from "next/cache";

import type { ActionError, ActionResult } from "@/features/auth/types";
import { toApiError } from "@/lib/api/errors";
import { rawServerCall, rawServerJson } from "@/lib/api/raw-server";

import { ticketSubject, type TopicKey } from "./help-content";
import { refId, type ChatAttachment, type Ref } from "./support-view";
import type { UploadSignature } from "@/features/uploads/types";

function fail(error: unknown): { ok: false; error: ActionError } {
  const e = toApiError(error);
  return { ok: false, error: { code: e.code, detail: e.detail, fieldErrors: e.fieldErrors, body: e.body } };
}

/**
 * Start a conversation. Sends topic, body and client_id in one call (H8); if
 * the API still creates an empty thread, the first message follows as a reply.
 */
export async function startConversation(input: { topic: TopicKey; order: string | null; orderCode: string | null; body: string; clientId: string; attachments?: ChatAttachment[] }): Promise<ActionResult<{ id: string }>> {
  try {
    const body = input.body.trim();
    const attachments = input.attachments ?? [];
    const created = await rawServerCall<{ id: string; messages?: unknown[] }>("customer", "/api/v1/shop/support/", {
      method: "POST",
      body: JSON.stringify({
        subject: ticketSubject(input.topic, input.orderCode, body),
        topic: input.topic,
        body,
        client_id: input.clientId,
        ...(attachments.length ? { attachments } : {}),
        ...(input.order ? { order: input.order } : {}),
      }),
    });
    if ((body || attachments.length) && !(created.messages && created.messages.length)) {
      await rawServerCall("customer", `/api/v1/shop/support/${encodeURIComponent(created.id)}/reply/`, {
        method: "POST",
        body: JSON.stringify({ body, client_id: input.clientId, ...(attachments.length ? { attachments } : {}) }),
      });
    }
    revalidatePath("/support");
    return { ok: true, data: { id: created.id } };
  } catch (error) {
    return fail(error);
  }
}

/** Only `body`, `attachments` and `client_id` are sent - never an author (H1). */
export async function sendMessage(ticketId: string, body: string, clientId: string, attachments: ChatAttachment[] = []): Promise<ActionResult> {
  try {
    await rawServerCall("customer", `/api/v1/shop/support/${encodeURIComponent(ticketId)}/reply/`, {
      method: "POST",
      body: JSON.stringify({ body: body.trim(), client_id: clientId, ...(attachments.length ? { attachments } : {}) }),
    });
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/** H7 - best effort. */
export async function markTicketRead(ticketId: string): Promise<void> {
  try {
    await rawServerCall("customer", `/api/v1/shop/support/${encodeURIComponent(ticketId)}/read/`, { method: "POST", body: "{}" });
  } catch {
    /* not available yet */
  }
}

export interface DestinationInput {
  phone: string;
  provider: "mtn" | "vod" | "atl";
  accountName: string;
  challengeId?: string;
  code?: string;
}

export type DestinationResult =
  | { status: "sent"; ticketId: string | null }
  | { status: "step_up"; challengeId: string; maskedPhone: string | null };

const PROVIDER = { mtn: "MTN MoMo", vod: "Telecel Cash", atl: "AirtelTigo Money" } as const;

/**
 * D8/D9: the buyer proposes a new MoMo destination for a failed refund; support
 * checks the name and applies it. With H3 the API asks for a code sent to the
 * account's phone first (step_up). Until H3 exists, the same details go to
 * support as a message in the refund's conversation.
 */
export async function requestRefundDestination(refund: { id: string; order: string; orderCode: string; amount: string; ticketId: string | null }, input: DestinationInput): Promise<ActionResult<DestinationResult>> {
  try {
    const r = await rawServerCall<{ ticket_id?: string | null }>("customer", `/api/v1/shop/refunds/${encodeURIComponent(refund.id)}/destination-request/`, {
      method: "POST",
      body: JSON.stringify({ phone: input.phone, provider: input.provider, account_name: input.accountName.trim(), ...(input.challengeId ? { challenge_id: input.challengeId, code: input.code } : {}) }),
    });
    revalidatePath("/account/refunds");
    return { ok: true, data: { status: "sent", ticketId: r.ticket_id ?? refund.ticketId } };
  } catch (error) {
    const e = toApiError(error);
    if (e.status === 403 && e.code === "step_up_required") {
      const b = (e.body ?? {}) as { challenge_id?: string; masked_phone?: string };
      if (b.challenge_id) return { ok: true, data: { status: "step_up", challengeId: b.challenge_id, maskedPhone: b.masked_phone ?? null } };
    }
    if (e.status !== 404 && e.status !== 405) return fail(error);
  }
  // Fallback until H3: the request goes to support as a message.
  try {
    const national = input.phone.replace(/^\+?233/, "0");
    const text = `Please send my refund of ₵${Number(refund.amount).toLocaleString("en-GH")} for ${refund.orderCode} to ${PROVIDER[input.provider]} ${national}, registered to ${input.accountName.trim()}.`;
    let ticketId = refund.ticketId;
    if (!ticketId) {
      const open = await rawServerJson<{ results?: Array<{ id: string; order?: Ref; status: string }> } | Array<{ id: string; order?: Ref; status: string }>>("customer", "/api/v1/shop/support/");
      const list = Array.isArray(open) ? open : (open.results ?? []);
      ticketId = list.find((t) => refId(t.order) === refund.order && t.status !== "resolved")?.id ?? null;
    }
    const clientId = `dest-${refund.id}-${Date.now()}`;
    if (ticketId) {
      await rawServerCall("customer", `/api/v1/shop/support/${encodeURIComponent(ticketId)}/reply/`, { method: "POST", body: JSON.stringify({ body: text, client_id: clientId }) });
    } else {
      const created = await rawServerCall<{ id: string }>("customer", "/api/v1/shop/support/", { method: "POST", body: JSON.stringify({ subject: `Refund for ${refund.orderCode}`, order: refund.order, topic: "refund", body: text, client_id: clientId }) });
      ticketId = created.id;
      const t = await rawServerJson<{ messages?: unknown[] }>("customer", `/api/v1/shop/support/${encodeURIComponent(ticketId)}/`);
      if (!t.messages?.length) await rawServerCall("customer", `/api/v1/shop/support/${encodeURIComponent(ticketId)}/reply/`, { method: "POST", body: JSON.stringify({ body: text, client_id: clientId }) });
    }
    revalidatePath("/support");
    return { ok: true, data: { status: "sent", ticketId } };
  } catch (error) {
    return fail(error);
  }
}

export async function acceptStoreCredit(refundId: string): Promise<ActionResult<{ wallet_balance?: string }>> {
  try {
    const data = await rawServerCall<{ wallet_balance?: string }>("customer", `/api/v1/shop/refunds/${encodeURIComponent(refundId)}/accept-store-credit/`, { method: "POST", body: "{}" });
    revalidatePath("/account/refunds");
    revalidatePath("/account");
    return { ok: true, data: data ?? {} };
  } catch (error) {
    return fail(error);
  }
}

/** Sign a photo/PDF upload into this buyer's own support folder (backend checks it on send). */
export async function signSupportUpload(): Promise<ActionResult<UploadSignature>> {
  try {
    const data = await rawServerCall<UploadSignature>("customer", "/api/v1/shop/uploads/sign/", {
      method: "POST",
      body: JSON.stringify({ purpose: "support" }),
    });
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}
