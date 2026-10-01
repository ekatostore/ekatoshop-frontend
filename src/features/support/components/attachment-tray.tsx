"use client";

import { AlertCircle, FileText, Loader2, Paperclip, X } from "lucide-react";
import { useRef } from "react";

import { cn } from "@/lib/cn";

import { ACCEPT_ATTR, type PendingFile } from "../attachments";

/** The paperclip: opens the file picker (camera or gallery on phones). */
export function AttachButton({ onFiles, disabled, className }: { onFiles: (files: FileList | null) => void; disabled?: boolean; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT_ATTR}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={disabled}
        aria-label="Attach photos or a PDF"
        className={cn("grid shrink-0 place-items-center rounded-full border border-border bg-surface text-secondary-text transition-colors hover:text-ink disabled:opacity-40", className)}
      >
        <Paperclip className="size-5" aria-hidden />
      </button>
    </>
  );
}

/** Picked files: thumbnail (or file icon), upload state, remove. */
export function AttachmentTray({ files, onRemove, className }: { files: PendingFile[]; onRemove: (key: string) => void; className?: string }) {
  if (!files.length) return null;
  return (
    <ul className={cn("flex flex-wrap gap-2", className)} aria-label="Attachments">
      {files.map((f) => (
        <li key={f.key} className={cn("relative size-16 overflow-hidden rounded-box border bg-background-modal", f.state === "failed" ? "border-danger" : "border-border-card")}>
          {f.preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
            <img src={f.preview} alt="" className={cn("size-full object-cover", f.state === "uploading" && "opacity-60")} />
          ) : (
            <span className="flex size-full flex-col items-center justify-center gap-0.5 px-1 text-center">
              <FileText className="size-5 text-secondary-text" aria-hidden />
              <span className="line-clamp-1 w-full break-all text-[10px] text-secondary-text leading-3">{f.name}</span>
            </span>
          )}
          {f.state === "uploading" ? (
            <span className="absolute inset-0 grid place-items-center">
              <Loader2 className="size-5 animate-spin text-ink" aria-label={`Uploading ${f.name}`} />
            </span>
          ) : null}
          {f.state === "failed" ? (
            <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-0.5 bg-signal-bad/90 py-0.5 text-[10px] text-on-solid">
              <AlertCircle className="size-3" aria-hidden /> Failed
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => onRemove(f.key)}
            aria-label={`Remove ${f.name}`}
            className="absolute top-0.5 right-0.5 grid size-5 place-items-center rounded-full bg-nav/80 text-on-solid hover:bg-nav"
          >
            <X className="size-3" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
