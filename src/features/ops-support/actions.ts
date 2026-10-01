"use server";

import { revalidatePath } from "next/cache";

import type { ActionError, ActionResult } from "@/features/auth/types";
import { refId, type ChatAction, type ChatAttachment, type Ref } from "@/features/support/support-view";
import { toApiError } from "@/lib/api/errors";
import { rawServerCall, rawServerJson } from "@/lib/api/raw-server";

function fail(error: unknown): { ok: false; error: ActionError } {
  const e = toApiError(error);
  return { ok: false, error: { code: e.code, detail: e.detail, fieldErrors: e.fieldErrors, body: e.body } };
}

const path = (id: string, tail = "") => `/api/v1/engagement/support/${encodeURIComponent(id)}/${tail}`;

/** Reply as staff: text, a system event, or an action card (messaging: create). The API sets the thread to pending. */
export async function staffReply(threadId: string, input: { body: string; kind?: "text" | "event" | "action"; action?: ChatAction; attachments?: ChatAttachment[]; clientId: string }): Promise<ActionResult> {
  try {
    await rawServerCall("staff", path(threadId, "reply/"), {
      method: "POST",
      body: JSON.stringify({
        body: input.body.trim(),
        ...(input.kind && input.kind !== "text" ? { kind: input.kind } : {}),
        ...(input.action ? { action: input.action } : {}),
        ...(input.attachments?.length ? { attachments: input.attachments } : {}),
        client_id: input.clientId,
      }),
    });
    revalidatePath("/ops/support");
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/** Close it (messaging: edit, or create if the backend relaxes it). */
export async function resolveThread(threadId: string): Promise<ActionResult> {
  try {
    await rawServerCall("staff", path(threadId, "resolve/"), { method: "POST", body: "{}" });
    revalidatePath("/ops/support");
    revalidatePath(`/ops/support/${threadId}`);
    return { ok: true, data: undefined };
  } catch (error) {
    const f = fail(error);
    if (f.error.code === "permission_denied" || toApiError(error).status === 403) {
      f.error.detail = "Your role can’t resolve conversations. An Owner can grant Messaging: edit in Settings → Roles.";
    }
    return f;
  }
}

/** Optional assignment: "me" or null to unassign. */
export async function assignThread(threadId: string, assignee: "me" | null): Promise<ActionResult> {
  try {
    await rawServerCall("staff", path(threadId, "assign/"), { method: "POST", body: JSON.stringify({ assignee }) });
    revalidatePath("/ops/support");
    revalidatePath(`/ops/support/${threadId}`);
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/** Staff read state - best effort. */
export async function markThreadRead(threadId: string): Promise<void> {
  try {
    await rawServerCall("staff", path(threadId, "read/"), { method: "POST", body: "{}" });
  } catch {
    /* not available yet */
  }
}

/**
 * After a failed refund is resolved on the Refunds screen, tell the buyer in
 * the refund's conversation. Best effort: never fails the refund action.
 */
export async function postRefundEvent(refundId: string, text: string): Promise<void> {
  try {
    const d = await rawServerJson<{ results?: Array<{ id: string; refund?: Ref; status: string }> } | Array<{ id: string; refund?: Ref; status: string }>>("staff", "/api/v1/engagement/support/", { query: { refund: refundId, ordering: "-last_activity_at" } });
    const list = (Array.isArray(d) ? d : (d.results ?? [])).filter((t) => refId(t.refund) === refundId);
    const thread = list[0];
    if (!thread) return;
    await rawServerCall("staff", path(thread.id, "reply/"), { method: "POST", body: JSON.stringify({ body: text, kind: "event", client_id: `refund-${refundId}-${Date.now()}` }) });
    revalidatePath(`/ops/support/${thread.id}`);
  } catch {
    /* the refund still resolved; the event is a courtesy */
  }
}
