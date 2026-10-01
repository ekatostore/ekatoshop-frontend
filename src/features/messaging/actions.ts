"use server";

import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";
import { serverApi, unwrap } from "@/lib/api/server";
import type { ActionError, ActionResult } from "@/features/auth/types";

function fail(error: unknown): { ok: false; error: ActionError } {
  const api = toApiError(error);
  return { ok: false, error: { code: api.code, detail: api.detail, fieldErrors: api.fieldErrors } };
}

export interface TemplateInput {
  key: string;
  name: string;
  trigger_event?: string;
  channels?: string[];
  state?: "active" | "draft";
}

export async function saveTemplate(input: TemplateInput, id?: string): Promise<ActionResult<{ id: string }>> {
  try {
    const api = await serverApi("staff");
    const body = { ...input, state: input.state ?? "draft", channels: input.channels ?? [], trigger_event: input.trigger_event ?? "" };
    const data = (await (id
      ? unwrap(api.PATCH("/api/v1/notifications/templates/{id}/", { params: { path: { id } }, body }))
      : unwrap(api.POST("/api/v1/notifications/templates/", { body })))) as { id: string };
    return { ok: true, data: { id: data.id } };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteTemplate(id: string): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    await unwrap(api.DELETE("/api/v1/notifications/templates/{id}/", { params: { path: { id } } }));
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Create/update one template body for one language + channel (unique on
 * template + language + channel).
 */
export async function saveTranslation(
  input: { template: string; language: string; channel: string; subject?: string; body: string },
  id?: string,
): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    const body = { ...input, subject: input.subject ?? "" };
    await (id
      ? unwrap(api.PATCH("/api/v1/notifications/translations/{id}/", { params: { path: { id } }, body }))
      : unwrap(api.POST("/api/v1/notifications/translations/", { body })));
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export async function drainOutbox(): Promise<ActionResult<{ processed: number }>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(api.POST("/api/v1/notifications/drain/", {}))) as { processed: number };
    return { ok: true, data: { processed: data.processed } };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteTranslation(id: string): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    await unwrap(api.DELETE("/api/v1/notifications/translations/{id}/", { params: { path: { id } } }));
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Proposed: POST notifications/templates/{id}/test/ {channel, body} - sends the
 * rendered message (sample data) to the signed-in staff member's own phone.
 */
export async function sendTemplateTest(
  templateId: string,
  channel: string,
  body: string,
): Promise<ActionResult<{ sent_to: string }>> {
  try {
    const data = await rawServerCall<{ sent_to?: string }>("staff", `/api/v1/notifications/templates/${templateId}/test/`, {
      method: "POST",
      body: JSON.stringify({ channel, body }),
    });
    return { ok: true, data: { sent_to: data?.sent_to ?? "" } };
  } catch (error) {
    const api = toApiError(error);
    if (api.status === 404 || api.status === 405) {
      return { ok: false, error: { code: "not_available", detail: "Test sends need a backend endpoint that isn't live yet." } };
    }
    return fail(error);
  }
}
