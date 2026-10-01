"use server";

import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";
import { serverApi, unwrap } from "@/lib/api/server";
import type { ActionError, ActionResult } from "@/features/auth/types";

import { noNulls } from "@/lib/api/body";

import type { AdminImage, AdminTier, BroadcastChannel, BroadcastCounts, CampaignAdmin, PublishNotify } from "./types";

/**
 * Campaign management actions (staff · campaigns area; publish needs approve).
 * The backend enforces the real guards - tiers freeze once the first buyer
 * pays, publish needs tiers/landed-cost/FX/deadline - and returns typed errors
 * we surface. These just carry the calls.
 */

function fail(error: unknown): { ok: false; error: ActionError } {
  const api = toApiError(error);
  return { ok: false, error: { code: api.code, detail: api.detail, fieldErrors: api.fieldErrors, retryAfter: api.retryAfter } };
}

export interface CampaignInput {
  product: string;
  supplier: string;
  category: string;
  title: string;
  description?: string;
  moq_target: number;
  per_buyer_cap?: number | null;
  deadline: string;
  keep_selling_after_moq: boolean;
  landed_cost_cny?: string | null;
  relaunch_of?: string | null;
  /** Supplier listing, e.g. a 1688.com URL. Send "" to clear it. */
  supplier_product_url?: string;
}

export interface NewTier {
  label: string;
  sequence: number;
  unit_price_ghs: string;
  min_quantity?: number | null;
  max_quantity?: number | null;
}

/**
 * POST campaigns/ with nested `tiers[]` and `image_urls[]` - one transaction,
 * so a bad tier rejects the whole create instead of leaving a half-built draft.
 */
export async function createCampaign(
  input: CampaignInput & { tiers: NewTier[]; image_urls: string[] },
): Promise<ActionResult<{ id: string; code: string; title: string }>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.POST("/api/v1/campaigns/campaigns/", { body: noNulls(input) }),
    )) as unknown as CampaignAdmin; // schema types current_tier loosely
    return { ok: true, data: { id: data.id, code: data.code, title: data.title } };
  } catch (error) {
    return fail(error);
  }
}

export async function updateCampaign(
  id: string,
  patch: Partial<CampaignInput>,
): Promise<ActionResult<{ id: string }>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.PATCH("/api/v1/campaigns/campaigns/{id}/", { params: { path: { id } }, body: noNulls(patch) }),
    )) as unknown as CampaignAdmin; // schema types current_tier loosely
    return { ok: true, data: { id: data.id } };
  } catch (error) {
    return fail(error);
  }
}

export interface PublishResult {
  shareUrl: string;
  /** Per-channel counts actually queued; null when no broadcast was requested. */
  broadcast: BroadcastCounts | null;
}

/**
 * POST campaigns/{id}/publish/. With `notify` the launch broadcast goes out in
 * the same call; without it the body is omitted (the previous behaviour).
 */
export async function publishCampaign(id: string, notify?: PublishNotify | null): Promise<ActionResult<PublishResult>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.POST("/api/v1/campaigns/campaigns/{id}/publish/", {
        params: { path: { id } },
        ...(notify ? { body: { notify } } : {}),
      }),
    )) as unknown as CampaignAdmin; // schema types current_tier loosely
    const broadcast = data.broadcast && Object.keys(data.broadcast).length > 0 ? data.broadcast : null;
    return { ok: true, data: { shareUrl: data.share_url ?? "", broadcast } };
  } catch (error) {
    return fail(error);
  }
}

/** Extras the nudge composer sends beyond the documented body (see the API gap list). */
export interface NudgeOptions {
  /** The edited message for the chosen channel; the template's text when unchanged. */
  body?: string;
  /** "Message selected" from the participants table - only these buyers. */
  customerIds?: string[];
  /** ISO time to send instead of now. */
  sendAt?: string;
}

/**
 * POST campaigns/{id}/nudge/ - message everyone holding a commitment. The
 * caller supplies the Idempotency-Key (one per dialog opening) so a double
 * click or a retry replays instead of messaging buyers twice; the backend also
 * enforces a cooldown (429 `nudge_cooldown`). `body`, `customer_ids` and
 * `send_at` are requested fields: the API ignores them until it supports them,
 * so today the saved template goes to every participant immediately.
 */
export async function nudgeBuyers(
  id: string,
  channels: BroadcastChannel[],
  idempotencyKey: string,
  options: NudgeOptions = {},
): Promise<ActionResult<{ queued: BroadcastCounts }>> {
  const extra = {
    ...(options.customerIds?.length ? { customer_ids: options.customerIds } : {}),
    ...(options.sendAt ? { send_at: options.sendAt } : {}),
  };
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.POST("/api/v1/campaigns/campaigns/{id}/nudge/", {
        params: { path: { id }, header: { "Idempotency-Key": idempotencyKey } },
        body: { template: "campaign_nudge", channels, audience: "participants", body: options.body ?? "", ...extra },
      }),
    )) as { queued: BroadcastCounts };
    return { ok: true, data: { queued: data.queued ?? {} } };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Proposed: POST campaigns/{id}/nudge/test/ - sends the composed message to
 * the signed-in staff member only, on one channel.
 */
export async function sendNudgeTest(
  id: string,
  channel: BroadcastChannel,
  body: string,
): Promise<ActionResult> {
  try {
    await rawServerCall("staff", `/api/v1/campaigns/campaigns/${id}/nudge/test/`, {
      method: "POST",
      body: JSON.stringify({ channel, body, template: "campaign_nudge" }),
    });
    return { ok: true, data: undefined };
  } catch (error) {
    const result = fail(error);
    if (result.error.code === "not_found" || /not found/i.test(result.error.detail)) {
      result.error.detail = "Test sends need a backend endpoint that isn't live yet.";
    }
    return result;
  }
}

/**
 * POST campaigns/{id}/extend-deadline/. `notify_buyers` (send the
 * deadline_extended template) is a requested field - ignored until supported.
 */
export async function extendDeadline(
  id: string,
  newDeadline: string,
  reason: string,
  notifyBuyers = false,
): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    const extra = { notify_buyers: notifyBuyers };
    await unwrap(
      api.POST("/api/v1/campaigns/campaigns/{id}/extend-deadline/", {
        params: { path: { id } },
        body: { new_deadline: newDeadline, reason: reason ?? "", ...extra },
      }),
    );
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export async function cancelCampaign(id: string, reason: string): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    await unwrap(
      api.POST("/api/v1/campaigns/campaigns/{id}/cancel/", {
        params: { path: { id } },
        body: { reason: reason ?? "" },
      }),
    );
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

// --- Tiers -------------------------------------------------------------------

export interface TierInput {
  campaign: string;
  label: string;
  sequence: number;
  unit_price_ghs: string;
  min_quantity?: number | null;
  max_quantity?: number | null;
  is_active?: boolean;
}

export async function createTier(input: TierInput): Promise<ActionResult<AdminTier>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(api.POST("/api/v1/campaigns/tiers/", { body: noNulls({ ...input, is_active: input.is_active ?? true }) }))) as AdminTier;
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteTier(id: string): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    await unwrap(api.DELETE("/api/v1/campaigns/tiers/{id}/", { params: { path: { id } } }));
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

// --- Images ------------------------------------------------------------------

export async function createImage(
  campaign: string,
  url: string,
  sortOrder: number,
): Promise<ActionResult<AdminImage>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.POST("/api/v1/campaigns/images/", { body: { campaign, url, sort_order: sortOrder } }),
    )) as AdminImage;
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteImage(id: string): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    await unwrap(api.DELETE("/api/v1/campaigns/images/{id}/", { params: { path: { id } } }));
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export async function failAndRefund(campaignId: string): Promise<ActionResult<{ refunds: number }>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.POST("/api/v1/finance/campaigns/{campaign_id}/fail-and-refund/", {
        params: { path: { campaign_id: campaignId } },
      }),
    )) as { refunds?: number };
    return { ok: true, data: { refunds: data.refunds ?? 0 } };
  } catch (error) {
    return fail(error);
  }
}
