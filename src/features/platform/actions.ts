"use server";

import { toApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";
import type { ActionError, ActionResult } from "@/features/auth/types";

import type { ChannelConfig, PermLevel, SettingsGroupName } from "./types";
import { noNulls } from "@/lib/api/body";

function fail(error: unknown): { ok: false; error: ActionError } {
  const api = toApiError(error);
  return { ok: false, error: { code: api.code, detail: api.detail, fieldErrors: api.fieldErrors } };
}

/** Settings groups (config-as-data) - settings_admin. Partial merge over defaults. */
export async function updateSettings(
  group: SettingsGroupName,
  payload: Record<string, unknown>,
): Promise<ActionResult<{ payload: Record<string, unknown> }>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.PUT("/api/v1/platform/settings/{group}/", { params: { path: { group } }, body: { payload } }),
    )) as { payload: Record<string, unknown> };
    return { ok: true, data: { payload: data.payload } };
  } catch (error) {
    return fail(error);
  }
}

/** Roles - tri-state matrix. "edit" = view+create+edit; approve/money never set here. */
export async function saveRole(
  input: {
    name?: string;
    description?: string;
    permissions: Record<string, PermLevel>;
    /** Requested (gap): full view/create/edit/approve matrix per area. Sent now. */
    permissions_matrix?: Record<string, Record<string, boolean>>;
  },
  id?: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const api = await serverApi("staff");
    if (id) {
      const data = (await unwrap(
        api.PATCH("/api/v1/auth/staff/roles/{id}/", { params: { path: { id } }, body: noNulls(input) }),
      )) as { id: string };
      return { ok: true, data: { id: data.id } };
    }
    if (!input.name) {
      return { ok: false, error: { code: "validation_error", detail: "Role name is required." } };
    }
    const data = (await unwrap(
      api.POST("/api/v1/auth/staff/roles/", { body: noNulls({ ...input, name: input.name }) }),
    )) as { id: string };
    return { ok: true, data: { id: data.id } };
  } catch (error) {
    return fail(error);
  }
}

export async function saveChannel(
  input: Partial<ChannelConfig>,
  id?: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const api = await serverApi("staff");
    if (id) {
      const data = (await unwrap(
        api.PATCH("/api/v1/notifications/channel-configs/{id}/", { params: { path: { id } }, body: noNulls(input) }),
      )) as { id: string };
      return { ok: true, data: { id: data.id } };
    }
    if (!input.channel) {
      return { ok: false, error: { code: "validation_error", detail: "Channel is required." } };
    }
    const data = (await unwrap(
      api.POST("/api/v1/notifications/channel-configs/", { body: noNulls({ ...input, channel: input.channel }) }),
    )) as { id: string };
    return { ok: true, data: { id: data.id } };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteChannel(id: string): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    await unwrap(api.DELETE("/api/v1/notifications/channel-configs/{id}/", { params: { path: { id } } }));
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/** POST auth/staff/invite/ - emails a 72-hour link to join with a role. */
export async function inviteStaff(email: string, roleId: string): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    await unwrap(api.POST("/api/v1/auth/staff/invite/", { body: { email, role_id: roleId } }));
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}
