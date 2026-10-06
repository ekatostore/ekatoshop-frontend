"use server";

import { revalidatePath } from "next/cache";

import type { ActionError, ActionResult } from "@/features/auth/types";
import type { UploadSignature } from "@/features/uploads/types";
import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";

import type { OwnReview } from "./types";

function fail(error: unknown): { ok: false; error: ActionError } {
  const e = toApiError(error);
  return { ok: false, error: { code: e.code, detail: e.detail, fieldErrors: e.fieldErrors, body: e.body } };
}

/** Sign a photo upload into this buyer's own reviews folder (the backend checks it on save). */
export async function signReviewUpload(): Promise<ActionResult<UploadSignature>> {
  try {
    const data = await rawServerCall<UploadSignature>("customer", "/api/v1/shop/uploads/sign/", {
      method: "POST",
      body: JSON.stringify({ purpose: "reviews" }),
    });
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}

/** Write or edit your review of a delivered order. */
export async function saveReview(orderId: string, input: { rating: number; body: string; photos: string[] }): Promise<ActionResult<OwnReview>> {
  try {
    const data = await rawServerCall<OwnReview>("customer", `/api/v1/shop/orders/${encodeURIComponent(orderId)}/review/`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
    revalidatePath(`/orders/${orderId}`);
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}

/** Ops: hide a review (abuse, private details) or publish it again. Audited. */
export async function setReviewVisibility(id: string, publish: boolean, reason = ""): Promise<ActionResult<{ id: string }>> {
  try {
    await rawServerCall("staff", `/api/v1/engagement/reviews/${encodeURIComponent(id)}/${publish ? "publish" : "hide"}/`, {
      method: "POST",
      body: JSON.stringify(publish ? {} : { reason }),
    });
    revalidatePath("/ops/campaigns/reviews");
    return { ok: true, data: { id } };
  } catch (error) {
    return fail(error);
  }
}
