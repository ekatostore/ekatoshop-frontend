"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * Built on the native <dialog>, so focus trapping, the top layer, Escape-to-
 * close and inert background come from the platform rather than a JS trap.
 * `variant="sheet"` slides up from the bottom on a phone (the default modal
 * centres). Clicking the backdrop closes.
 *
 * Anatomy follows the console action dialogs (schedule report, extend
 * deadline, hold, edit quantity, last mile, MOQ confirm): a bold title with a
 * one-line consequence underneath, a padded body, and a tinted footer that
 * holds Cancel + the primary action. `size` matches the widths those designs
 * use; `hideClose` drops the corner ✕ where the footer already has Cancel.
 */
export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  /** Optional element rendered before the title (e.g. a success tick). */
  icon?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** Left side of the footer - hints like "Sends immediately" or secondary actions. */
  footerStart?: ReactNode;
  variant?: "modal" | "sheet";
  /** sm ≈ 448px (default) · md ≈ 500px · lg ≈ 540px · xl ≈ 640px. */
  size?: "sm" | "md" | "lg" | "xl";
  hideClose?: boolean;
}

const WIDTHS = {
  sm: "max-w-md",
  md: "max-w-[500px]",
  lg: "max-w-[540px]",
  xl: "max-w-[640px]",
} as const;

export function Dialog({
  open,
  onClose,
  title,
  description,
  icon,
  children,
  footer,
  footerStart,
  variant = "modal",
  size = "sm",
  hideClose = false,
}: DialogProps) {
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
        "bg-transparent p-0 backdrop:bg-ink/40",
        variant === "sheet"
          ? cn("mt-auto mb-0 w-full sm:mx-auto sm:my-auto", size === "sm" ? "max-w-lg" : WIDTHS[size])
          : cn("m-auto w-[calc(100%-2rem)]", WIDTHS[size]),
      )}
    >
      <div
        className={cn(
          "flex max-h-[88dvh] flex-col overflow-hidden bg-surface shadow-modal",
          variant === "sheet" ? "rounded-t-card sm:rounded-card" : "rounded-card",
        )}
        onClick={(event) => event.stopPropagation()}
      >
        {title ? (
          <div className="flex items-start justify-between gap-4 border-border-hairline border-b px-5 py-4">
            <div className="flex min-w-0 items-start gap-2.5">
              {icon ? <span className="mt-0.5 shrink-0">{icon}</span> : null}
              <div className="flex min-w-0 flex-col gap-1">
                <h2 className="font-bold text-title-lg text-ink">{title}</h2>
                {description ? (
                  <div className="text-body text-secondary-text">{description}</div>
                ) : null}
              </div>
            </div>
            {hideClose ? null : (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid size-8 shrink-0 place-items-center rounded-btn-desktop text-secondary-text hover:bg-background-modal hover:text-ink"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        ) : null}

        {children ? <div className="overflow-y-auto px-5 py-4">{children}</div> : null}

        {footer || footerStart ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-border-hairline border-t bg-table-head px-5 py-3.5">
            <div className="flex min-w-0 items-center gap-2">{footerStart}</div>
            <div className="flex items-center gap-2">{footer}</div>
          </div>
        ) : null}
      </div>
    </dialog>
  );
}
