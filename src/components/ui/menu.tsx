"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * A small dropdown for user menus and row actions. Controlled internally;
 * closes on outside-click, Escape, or selecting an item. `trigger` is the
 * visual content - the Menu supplies the actual button so there's no nested
 * button. Deliberately light: no arrow-key roving (add Radix/base-ui if a
 * screen needs full menu semantics).
 */
export function Menu({
  trigger,
  align = "end",
  children,
  className,
}: {
  trigger: ReactNode;
  align?: "start" | "end";
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex items-center rounded-btn-desktop focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {trigger}
      </button>

      {open ? (
        <div
          role="menu"
          onClick={() => setOpen(false)}
          className={cn(
            "absolute z-50 mt-1.5 min-w-52 rounded-box border border-border bg-surface p-1 shadow-modal",
            align === "end" ? "right-0" : "left-0",
            className,
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

const itemClass =
  "flex w-full items-center gap-2.5 rounded-input-sm px-2.5 py-2 text-left text-body";

export function MenuItem({
  children,
  onSelect,
  href,
  danger,
}: {
  children: ReactNode;
  onSelect?: () => void;
  href?: string;
  danger?: boolean;
}) {
  const className = cn(itemClass, "hover:bg-background-modal", danger ? "text-danger" : "text-ink");
  if (href) {
    return (
      <Link href={href} role="menuitem" className={className}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" role="menuitem" onClick={onSelect} className={className}>
      {children}
    </button>
  );
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return (
    <div className="px-2.5 pt-2 pb-1 text-caption text-muted">{children}</div>
  );
}

export function MenuSeparator() {
  return <div className="my-1 h-px bg-border-hairline" role="separator" />;
}
