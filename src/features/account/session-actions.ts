"use server";

import { revalidatePath } from "next/cache";

import type { ActionError, ActionResult } from "@/features/auth/types";
import { toApiError } from "@/lib/api/errors";
import { rawServerCall, rawServerJson } from "@/lib/api/raw-server";

export interface DeviceSession {
  id: string;
  user_agent?: string;
  device?: string;
  location?: string;
  /** country_code drives the flag next to "Ghana · MTN". */
  location_info?: { country_code?: string | null } | null;
  ip?: string;
  last_active_at?: string;
  created_at?: string;
  current?: boolean;
}

export async function getSecurity(): Promise<{ sessions: DeviceSession[]; activity: { what: string; at: string }[] }> {
  const [raw, activity] = await Promise.all([
    rawServerJson<unknown>("customer", "/api/v1/auth/customer/sessions/").catch(() => []),
    rawServerJson<{ what: string; at: string }[]>("customer", "/api/v1/shop/account/activity/").catch(() => []),
  ]);
  const r = raw as { results?: DeviceSession[]; sessions?: DeviceSession[] } | DeviceSession[];
  const sessions = Array.isArray(r) ? r : (r.results ?? r.sessions ?? []);
  return { sessions, activity };
}

function fail(error: unknown): { ok: false; error: ActionError } {
  const e = toApiError(error);
  return { ok: false, error: { code: e.code, detail: e.detail, fieldErrors: e.fieldErrors, body: e.body } };
}

export async function signOutDevice(id: string): Promise<ActionResult> {
  try {
    await rawServerCall("customer", `/api/v1/auth/customer/sessions/${encodeURIComponent(id)}/`, { method: "DELETE" });
    revalidatePath("/account/security");
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export async function signOutOthers(): Promise<ActionResult> {
  try {
    await rawServerCall("customer", "/api/v1/auth/customer/sessions/revoke-others/", { method: "POST" });
    revalidatePath("/account/security");
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}
