import type { UploadSignature } from "./types";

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
    throw new Error(`Cloudinary upload failed (${res.status})`);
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
  opts: { w?: number; h?: number; fill?: boolean } = {},
): string {
  if (!url || !url.includes("/upload/")) return url ?? "";
  const parts = ["f_auto", "q_auto"];
  if (opts.fill && opts.w && opts.h) parts.push("c_fill");
  if (opts.w) parts.push(`w_${opts.w}`);
  if (opts.h) parts.push(`h_${opts.h}`);
  return url.replace("/upload/", `/upload/${parts.join(",")}/`);
}
