"use server";

import { toApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";
import type { ActionError, ActionResult } from "@/features/auth/types";

import type { UploadFolder, UploadSignature } from "./types";

/**
 * Sign a Cloudinary direct upload (staff). Image bytes never touch our server - 
 * the client uploads straight to Cloudinary with these params. Returns
 * `storage_unconfigured` (503) as a normal action error when the Cloudinary env
 * isn't set, so the UI can say so plainly.
 */
export async function signUpload(
  folder: UploadFolder,
): Promise<ActionResult<UploadSignature>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.POST("/api/v1/platform/uploads/sign/", { body: { folder } }),
    )) as UploadSignature;
    return { ok: true, data };
  } catch (error) {
    const api = toApiError(error);
    const err: ActionError = { code: api.code, detail: api.detail };
    return { ok: false, error: err };
  }
}
