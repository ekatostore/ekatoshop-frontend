"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { Avatar, Button } from "@/components/ui";
import type { ActionResult } from "@/features/auth/types";

import { uploadFailureReason, uploadToCloudinary } from "./cloudinary";
import type { UploadSignature } from "./types";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Profile photo for customers and staff. The file goes straight from the
 * browser to Cloudinary (signed by `sign`), then `save` stores the URL on the
 * profile. `save("")` removes it and initials show again.
 */
export function AvatarEditor({
  name,
  url,
  sign,
  save,
  hint = "Shown on your account and in messages.",
}: {
  name: string;
  url?: string | null;
  sign: () => Promise<ActionResult<UploadSignature>>;
  /** Returns an error message, or null when saved. */
  save: (avatarUrl: string) => Promise<string | null>;
  hint?: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);

  function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!TYPES.includes(file.type)) return setError("Choose a JPG, PNG, WebP or HEIC photo.");
    if (file.size > MAX_BYTES) return setError("Choose a photo under 5 MB.");
    setBusy("upload");
    start(async () => {
      try {
        const signed = await sign();
        if (!signed.ok) {
          setError(
            signed.error.code === "storage_unconfigured"
              ? "Photo uploads aren’t set up yet."
              : signed.error.detail,
          );
          return;
        }
        const uploaded = await uploadToCloudinary(file, signed.data);
        const err = await save(uploaded);
        if (err) return setError(err);
        router.refresh();
      } catch (e) {
        setError(`The photo didn’t upload. ${uploadFailureReason(e)}`);
      } finally {
        setBusy(null);
        if (input.current) input.current.value = "";
      }
    });
  }

  function remove() {
    setError(null);
    setBusy("remove");
    start(async () => {
      const err = await save("");
      setBusy(null);
      if (err) return setError(err);
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-4">
      <Avatar name={name || "?"} src={url} size="xl" />
      <div className="flex min-w-0 flex-col gap-2">
        <p className="text-body text-secondary-text">{hint}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            intent="ghost"
            size="desktop"
            loading={pending && busy === "upload"}
            disabled={pending}
            onClick={() => input.current?.click()}
          >
            {url ? "Change photo" : "Upload photo"}
          </Button>
          {url ? (
            <Button
              type="button"
              intent="link"
              disabled={pending}
              onClick={remove}
              className="text-danger"
            >
              {pending && busy === "remove" ? "Removing…" : "Remove photo"}
            </Button>
          ) : null}
        </div>
        {error ? (
          <p className="text-caption text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <input
          ref={input}
          type="file"
          accept={TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </div>
    </div>
  );
}
