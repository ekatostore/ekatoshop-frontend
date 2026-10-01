/** Signed Cloudinary direct-upload params from POST /platform/uploads/sign/. */
/** `avatars` signs into the staff member's own folder (avatars/staff/<id>). */
export type UploadFolder = "campaigns" | "products" | "misc" | "avatars";

export interface UploadSignature {
  cloud_name: string;
  api_key: string;
  timestamp: number;
  folder: string;
  signature: string;
  upload_url: string;
  /** The backend may sign extra params (e.g. allowed_formats); forwarded as-is. */
  [key: string]: string | number | undefined;
}
