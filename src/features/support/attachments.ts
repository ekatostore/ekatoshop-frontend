"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ActionResult } from "@/features/auth/types";
import { uploadFailureReason, uploadToCloudinary } from "@/features/uploads/cloudinary";
import type { UploadSignature } from "@/features/uploads/types";

import type { ChatAttachment } from "./support-view";

/** Exactly what the backend accepts for support attachments. */
export const ACCEPT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "application/pdf",
] as const;
export const MAX_FILES = 5;
export const MAX_BYTES = 10 * 1024 * 1024;
export const ACCEPT_ATTR =
  ".jpg,.jpeg,.png,.webp,.heic,.pdf,image/jpeg,image/png,image/webp,image/heic,application/pdf";

/** Some browsers give HEIC photos an empty type; fall back to the extension. */
export function fileType(file: Pick<File, "name" | "type">): string {
  if (file.type) return file.type === "image/heif" ? "image/heic" : file.type;
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  return (
    (
      {
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        png: "image/png",
        webp: "image/webp",
        heic: "image/heic",
        heif: "image/heic",
        pdf: "application/pdf",
      } as Record<string, string>
    )[ext] ?? ""
  );
}

/** null when the file can be attached, else what to tell the person. */
export function checkFile(file: Pick<File, "name" | "type" | "size">): string | null {
  if (!(ACCEPT_TYPES as readonly string[]).includes(fileType(file)))
    return `${file.name}: attach a photo (JPG, PNG, WebP, HEIC) or a PDF.`;
  if (file.size > MAX_BYTES) return `${file.name} is over 10 MB. Try a smaller photo.`;
  return null;
}

export interface PendingFile {
  key: string;
  name: string;
  type: string;
  /** Local preview for images the browser can draw (not HEIC). */
  preview: string | null;
  state: "uploading" | "done" | "failed";
  file?: ChatAttachment;
}

/**
 * Picked files for one message. Each uploads straight to Cloudinary as soon as
 * it's picked (signed by `sign`), so sending is instant once they're done.
 */
export function useAttachments(sign: () => Promise<ActionResult<UploadSignature>>) {
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const previews = useRef(new Set<string>());

  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const drop = (p: PendingFile | undefined) => {
    if (p?.preview) {
      URL.revokeObjectURL(p.preview);
      previews.current.delete(p.preview);
    }
  };

  // Mirror of `files` so `add` can check the limit without side effects inside a state updater.
  const current = useRef<PendingFile[]>([]);
  useEffect(() => {
    current.current = files;
  }, [files]);

  const upload = useCallback(
    async (key: string, file: File, type: string) => {
      try {
        const signed = await sign();
        if (!signed.ok) {
          setNotice(
            signed.error.code === "storage_unconfigured"
              ? "Attachments aren’t set up yet. Describe it in words for now."
              : signed.error.detail,
          );
          setFiles((f) => f.map((x) => (x.key === key ? { ...x, state: "failed" } : x)));
          return;
        }
        const url = await uploadToCloudinary(file, signed.data);
        setFiles((f) =>
          f.map((x) =>
            x.key === key
              ? {
                  ...x,
                  state: "done",
                  file: { url, name: file.name, content_type: type, size: file.size },
                }
              : x,
          ),
        );
      } catch (e) {
        setNotice(`${file.name} didn’t upload. ${uploadFailureReason(e)}`);
        setFiles((f) => f.map((x) => (x.key === key ? { ...x, state: "failed" } : x)));
      }
    },
    [sign],
  );

  const add = useCallback(
    (list: FileList | File[] | null) => {
      if (!list) return;
      setNotice(null);
      const picked = Array.from(list);
      const room = MAX_FILES - current.current.length;
      if (picked.length > room)
        setNotice(`You can attach up to ${MAX_FILES} files to one message.`);
      const added: Array<{ item: PendingFile; file: File }> = [];
      for (const file of picked.slice(0, Math.max(0, room))) {
        const problem = checkFile(file);
        if (problem) {
          setNotice(problem);
          continue;
        }
        const type = fileType(file);
        const key = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const preview =
          type.startsWith("image/") && type !== "image/heic" ? URL.createObjectURL(file) : null;
        if (preview) previews.current.add(preview);
        added.push({ item: { key, name: file.name, type, preview, state: "uploading" }, file });
      }
      if (!added.length) return;
      current.current = [...current.current, ...added.map((a) => a.item)];
      setFiles((f) => [...f, ...added.map((a) => a.item)]);
      for (const a of added) void upload(a.item.key, a.file, a.item.type);
    },
    [upload],
  );

  const remove = useCallback((key: string) => {
    setFiles((f) => {
      drop(f.find((x) => x.key === key));
      return f.filter((x) => x.key !== key);
    });
  }, []);

  /** Clears the tray after sending. Previews stay alive for the optimistic bubble until unmount. */
  const clear = useCallback(() => {
    setFiles([]);
    setNotice(null);
  }, []);

  const ready = files
    .filter((f) => f.state === "done" && f.file)
    .map((f) => f.file as ChatAttachment);
  return {
    files,
    ready,
    notice,
    setNotice,
    add,
    remove,
    clear,
    uploading: files.some((f) => f.state === "uploading"),
    failed: files.some((f) => f.state === "failed"),
    full: files.length >= MAX_FILES,
  };
}
