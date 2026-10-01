import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * Text input with inline prefix/suffix - "₵ 950 per container", "14 days",
 * "+2.0%". The adornments sit inside the border so the field reads as one
 * value, as the settings designs show.
 */
export const AdornedInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, "prefix"> & { prefix?: ReactNode; suffix?: ReactNode; mono?: boolean }
>(function AdornedInput({ prefix, suffix, mono = true, className, disabled, ...props }, ref) {
  return (
    <span
      className={cn(
        "flex h-input-mobile items-center gap-1.5 rounded-input-sm border border-border bg-surface px-3 lg:h-input-desktop",
        "focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15",
        disabled && "bg-table-head",
        className,
      )}
    >
      {prefix ? <span className={cn("shrink-0 text-body-lg text-ink", mono && "font-mono")}>{prefix}</span> : null}
      <input
        ref={ref}
        disabled={disabled}
        className={cn("min-w-0 flex-1 bg-transparent text-body-lg text-ink outline-none disabled:text-secondary-text", mono && "font-mono")}
        {...props}
      />
      {suffix ? <span className={cn("shrink-0 text-body-lg text-ink", mono && "font-mono")}>{suffix}</span> : null}
    </span>
  );
});
