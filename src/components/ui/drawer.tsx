"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";

import { cn } from "@/lib/cn";

/**
 * Right-hand edit panel ("Edit category"). Built on the native <dialog> like
 * `Dialog`, so focus trapping, Escape and the backdrop come from the browser.
 * Full width on a phone, 380px from `sm` up.
 */
export function Drawer({
  open,
  onClose,
  title,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  /** Sticky bottom area - Cancel / Save. */
  footer?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className={cn(
        "m-0 ml-auto h-dvh max-h-dvh w-full max-w-full bg-transparent p-0 backdrop:bg-ink/40 sm:max-w-[380px]",
        className,
      )}
    >
      <div className="flex h-full flex-col bg-surface shadow-modal" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 px-5 pt-[calc(env(safe-area-inset-top)+1rem)] pb-3">
          <h2 className="font-bold text-title-lg text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 shrink-0 place-items-center rounded-btn-desktop text-secondary-text hover:bg-background-modal hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-4">{children}</div>
        {footer ? <div className="border-border-hairline border-t px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">{footer}</div> : null}
      </div>
    </dialog>
  );
}
