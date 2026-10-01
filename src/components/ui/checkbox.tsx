"use client";

import { Check } from "lucide-react";
import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/lib/cn";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  children?: ReactNode;
  /**
   * `compact` is the small accent square the console tables and dialog
   * options use (participants, "Attach as", "Tell the buyers…"): a filled
   * blue square when on, an outlined one when off, label in ink.
   */
  size?: "md" | "compact";
}

/**
 * The native input stays in the DOM (keyboard, form state, autofill); the
 * square is drawn over it with peer styles.
 */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { className, children, size = "md", ...props },
  ref,
) {
  if (size === "compact") {
    return (
      <label
        className={cn(
          "inline-flex cursor-pointer items-center gap-2 text-body text-ink",
          props.disabled && "cursor-not-allowed opacity-60",
          className,
        )}
      >
        <span className="relative grid size-4 shrink-0 place-items-center">
          <input
            ref={ref}
            type="checkbox"
            className={cn(
              "peer size-3 appearance-none rounded-[2px] border border-muted bg-surface",
              "checked:border-accent checked:bg-accent",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
            )}
            {...props}
          />
        </span>
        {children ? <span>{children}</span> : null}
      </label>
    );
  }

  return (
    <label className={cn("flex cursor-pointer items-start gap-2.5 text-body", className)}>
      <span className="relative mt-px grid size-[18px] shrink-0 place-items-center">
        <input
          ref={ref}
          type="checkbox"
          className={cn(
            "peer size-[18px] appearance-none rounded-input-sm border border-border bg-surface",
            "checked:border-primary checked:bg-primary",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
            "disabled:opacity-50",
          )}
          {...props}
        />
        <Check
          aria-hidden
          className="pointer-events-none absolute size-3 text-primary-foreground opacity-0 peer-checked:opacity-100"
          strokeWidth={3}
        />
      </span>
      {children ? <span className="text-secondary-text">{children}</span> : null}
    </label>
  );
});
