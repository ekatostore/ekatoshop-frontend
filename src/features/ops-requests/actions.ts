"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/features/auth/types";
import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";

import type { DemandStatus } from "./types";

const BASE = "/api/v1/engagement/product-requests";

async function run(path: string, init: RequestInit): Promise<ActionResult> {
  try {
    await rawServerCall("staff", path, init);
    revalidatePath("/ops/campaigns/requests", "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    const e = toApiError(error);
    return { ok: false, error: { code: e.code, detail: e.detail, fieldErrors: e.fieldErrors, body: e.body } };
  }
}

/** Change a demand group's status (applies to every request in it). */
export async function setDemandStatus(id: string, status: Exclude<DemandStatus, "seeded">) {
  return run(`${BASE}/${encodeURIComponent(id)}/`, { method: "PATCH", body: JSON.stringify({ status }) });
}

/** Link a campaign (buyers see "Group buy open"; everyone who asked is told when it's live), or unlink with null. */
export async function linkDemandCampaign(id: string, campaignId: string | null) {
  return run(`${BASE}/${encodeURIComponent(id)}/`, { method: "PATCH", body: JSON.stringify({ campaign: campaignId }) });
}

/** Fold other groups into this one. */
export async function mergeDemand(id: string, ids: string[]) {
  return run(`${BASE}/${encodeURIComponent(id)}/merge/`, { method: "POST", body: JSON.stringify({ ids }) });
}
