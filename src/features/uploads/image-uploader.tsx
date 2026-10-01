"use client";

import { ImagePlus } from "lucide-react";
import { useRef, useState } from "react";

import { Callout, Spinner } from "@/components/ui";
import { cn } from "@/lib/cn";

import { uploadFailureReason, uploadToCloudinary } from "./cloudinary";
import { signUpload } from "./sign";
import type { UploadFolder } from "./types";

const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Signed direct-to-Cloudinary image upload. Picks a file, gets a signature,
 * uploads to Cloudinary, and hands the resulting `secure_url` back via
 * `onUploaded`. The client-side type/size check is fast feedback only - the
 * durable limit belongs in the signed request or a Cloudinary upload preset.
 */
export function ImageUploader({
  folder,
  onUploaded,
  disabled,
  label = "Upload image",
  variant = "button",
  className,
}: {
  folder: UploadFolder;
  onUploaded: (url: string) => void | Promise<void>;
  disabled?: boolean;
  label?: string;
  /** `tile`: the square dashed "Drop images or browse" cell used in image grids. */
  variant?: "button" | "tile";
  className?: string;
}) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    if (!ALLOWED.includes(file.type)) {
      setError("Use a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Image must be under 10 MB.");
      return;
    }

    setBusy(true);
    try {
      const signed = await signUpload(folder);
      if (!signed.ok) {
        setError(
          signed.error.code === "storage_unconfigured"
            ? "Image uploads aren't configured yet."
            : signed.error.detail,
        );
        return;
      }
      const url = await uploadToCloudinary(file, signed.data);
      await onUploaded(url);
    } catch (e) {
      setError(`The image didn’t upload. ${uploadFailureReason(e)}`);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  if (variant === "tile") {
    return (
      <div className={cn("flex flex-col gap-1.5", className)}>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files?.[0];
            if (file) void handleFile(file);
          }}
          disabled={busy || disabled}
          className={cn(
            "grid aspect-3/2 w-full place-items-center rounded-box border border-dashed px-2 text-center text-caption text-secondary-text transition-colors duration-150",
            dragging
              ? "border-accent bg-callout-info text-accent"
              : "border-border hover:border-muted hover:text-ink",
            "disabled:opacity-60",
          )}
        >
          {busy ? <Spinner className="size-4" /> : <span className="font-medium">{label}</span>}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />
        {error ? <p className="text-caption text-danger">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy || disabled}
        className={cn(
          "flex items-center justify-center gap-2 rounded-box border border-dashed border-border px-4 py-3 text-body text-secondary-text",
          "hover:border-muted hover:text-ink disabled:opacity-60",
        )}
      >
        {busy ? <Spinner className="size-4" /> : <ImagePlus className="size-4" />}
        {busy ? "Uploading…" : label}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />
      {error ? <Callout tone="error">{error}</Callout> : null}
    </div>
  );
}
