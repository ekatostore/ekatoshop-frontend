import type { UploadSignature } from "./types";

/** Cloudinary answered but refused the upload (status + its own reason). */
export class UploadError extends Error {
  constructor(
    readonly status: number,
    readonly serviceMessage: string,
  ) {
    super(`Cloudinary upload failed (${status})${serviceMessage ? `: ${serviceMessage}` : ""}`);
    this.name = "UploadError";
  }
}

/**
 * Why an upload failed, as a sentence to show after "The photo didn't upload."
 * Only a failure with no answer at all is blamed on the connection.
 */
export function uploadFailureReason(error: unknown): string {
  if (error instanceof UploadError) {
    if (error.status === 401 || error.status === 403) {
      return "Photo uploads aren’t working right now. Please try again later or contact support.";
    }
    if (error.status === 400 || error.status === 413 || error.status === 415) return "Try a JPG, PNG or WebP photo.";
    return "Please try again in a moment.";
  }
  return "Check your connection and try again.";
}

/**
 * POST the file straight to Cloudinary with the signed params. Every field the
 * sign endpoint returned (except the endpoint URL and cloud name) is forwarded
 * verbatim, so if the backend later signs extra params - allowed_formats, a
 * size cap, an upload preset - they ride along with no client change. Returns
 * the delivered `secure_url` to store on the record.
 */
export async function uploadToCloudinary(file: File, signed: UploadSignature): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  for (const [key, value] of Object.entries(signed)) {
    if (key === "upload_url" || key === "cloud_name" || value === undefined) continue;
    form.append(key, String(value));
  }

  const res = await fetch(signed.upload_url, { method: "POST", body: form });
  if (!res.ok) {
    let reason = "";
    try {
      reason = ((await res.json()) as { error?: { message?: string } }).error?.message ?? "";
    } catch {
      // not JSON - keep the status alone
    }
    // The visitor gets a plain message; the real reason goes to the console for us.
    console.error(`[upload] Cloudinary refused the upload (${res.status}): ${reason}`);
    throw new UploadError(res.status, reason);
  }
  const json = (await res.json()) as { secure_url?: string };
  if (!json.secure_url) throw new Error("Cloudinary returned no URL");
  return json.secure_url;
}

/**
 * Build a delivery URL with automatic format/quality (WebP/AVIF) and optional
 * resize - no re-upload, no signing, and lighter for mobile-data buyers. Only
 * rewrites Cloudinary URLs; anything else is returned untouched.
 */
export function cldUrl(
  url: string | null | undefined,
  opts: { w?: number; h?: number; fill?: boolean; eco?: boolean } = {},
): string {
  if (!url || !url.includes("/upload/")) return url ?? "";
  // eco: stronger compression for lite mode (data saver).
  const parts = ["f_auto", opts.eco ? "q_auto:eco" : "q_auto"];
  if (opts.fill && opts.w && opts.h) parts.push("c_fill");
  else if (opts.w || opts.h) parts.push("c_limit");   // resize down only - never enlarge a small original
  if (opts.w) parts.push(`w_${opts.w}`);
  if (opts.h) parts.push(`h_${opts.h}`);
  return url.replace("/upload/", `/upload/${parts.join(",")}/`);
}

/**
 * src + srcSet + sizes for an <img>: the browser downloads the smallest version
 * that fits (not the multi-megabyte original). Lite mode drops the largest width
 * and compresses harder. Non-Cloudinary URLs pass through unchanged.
 */
export function cldResponsive(url: string, widths: number[], opts: { sizes: string; lite?: boolean }) {
  if (!url.includes("/upload/")) return { src: url };
  const ws = opts.lite && widths.length > 1 ? widths.slice(0, -1) : widths;
  const eco = Boolean(opts.lite);
  return {
    src: cldUrl(url, { w: ws[Math.min(1, ws.length - 1)], eco }),
    srcSet: ws.map((w) => `${cldUrl(url, { w, eco })} ${w}w`).join(", "),
    sizes: opts.sizes,
  };
}
