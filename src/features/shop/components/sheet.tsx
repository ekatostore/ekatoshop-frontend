"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/cn";

/**
 * Bottom sheet on phones, centred dialog from md. Slides up, fades the page;
 * drag the handle (or swipe the sheet) down to close; Esc closes; focus moves
 * in on open and back to the opener on close; page scroll is locked meanwhile.
 */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const [drag, setDrag] = useState(0);
  const startY = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
      (opener.current as HTMLElement | null)?.focus?.();
      setDrag(0);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
      <div aria-hidden className="eka-fade absolute inset-0 bg-ink/50" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "relative flex max-h-[92dvh] w-full flex-col rounded-t-[20px] bg-surface shadow-modal outline-none",
          "eka-sheet md:max-w-md md:rounded-[16px]",
          className,
        )}
        style={drag ? { transform: `translateY(${drag}px)`, transition: "none" } : undefined}
        onPointerDown={(e) => {
          // Drag only from the handle area / header - never from a button, link or input:
          // capturing the pointer there would swallow their clicks (the close ✕ did nothing).
          const t = e.target as HTMLElement;
          if (t.closest("button, a, input, textarea, select, [role='button']")) return;
          if (t.closest("[data-sheet-handle]")) {
            startY.current = e.clientY;
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }
        }}
        onPointerMove={(e) => startY.current !== null && setDrag(Math.max(0, e.clientY - startY.current))}
        onPointerUp={() => {
          if (startY.current === null) return;
          startY.current = null;
          if (drag > 90) onClose();
          else setDrag(0);
        }}
      >
        <div data-sheet-handle className="flex shrink-0 cursor-grab touch-none flex-col px-5 pt-2.5 pb-3 md:cursor-default md:pt-5">
          <span aria-hidden className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border md:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id={titleId} className="font-bold text-display lg:text-[1.25rem] text-ink leading-7">{title}</h2>
              {subtitle ? <div className="mt-0.5 text-body text-secondary-text">{subtitle}</div> : null}
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 grid size-9 shrink-0 place-items-center rounded-btn text-secondary-text transition-colors hover:bg-background-modal hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
              <X className="size-5" aria-hidden />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">{children}</div>
        {footer ? <div className="shrink-0 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)]">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
