import { Plus, X } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * Pill-shaped toggle - the audience picker in the nudge composer. Selected
 * chips fill with ink, the rest sit on the modal grey.
 */
export function Chip({
  selected = false,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-chip px-3 font-semibold text-body-sm transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        "disabled:cursor-not-allowed disabled:opacity-50",
        selected
          ? "bg-primary text-primary-foreground"
          : "bg-background-modal text-ink hover:enabled:bg-hatch-a",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** Ink token with a remove ✕ - recipients in "Send to". */
export function TokenChip({
  children,
  onRemove,
  removeLabel,
}: {
  children: ReactNode;
  onRemove: () => void;
  removeLabel: string;
}) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-chip bg-primary pr-2 pl-3 font-semibold text-body-sm text-primary-foreground">
      {children}
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        className="grid size-4 place-items-center rounded-full opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-accent"
      >
        <X className="size-3" strokeWidth={3} />
      </button>
    </span>
  );
}

/** Dashed "+ Add" pill that sits after a run of token chips. */
export function AddChip({ children, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-chip border border-muted border-dashed px-3 text-body-sm text-secondary-text",
        "hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-accent",
        className,
      )}
      {...props}
    >
      <Plus className="size-3" aria-hidden />
      {children}
    </button>
  );
}
