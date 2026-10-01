"use client";

import { forwardRef, type InputHTMLAttributes } from "react";

import { cn } from "@/lib/cn";
import { DEFAULT_DIAL_CODE, formatAsYouType } from "@/lib/format/phone";

import { inputVariants } from "./variants";

export interface PhoneInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size" | "value" | "onChange"> {
  value: string;
  /** Receives the raw national text; convert with `toE164` before submitting. */
  onValueChange: (value: string) => void;
  invalid?: boolean;
}

/**
 * Ghana-only at launch (and the backend is asked to refuse other countries - 
 * API gap C3), so the dial code is its own fixed box rather than a picker; a
 * chevron that opened nothing would mislead. Formats as you type; the form
 * converts to E.164 on submit. `className` sizes the pair.
 */
export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(function PhoneInput(
  { className, value, onValueChange, invalid, ...props },
  ref,
) {
  return (
    <div className={cn("flex gap-2", className)}>
      <span
        aria-hidden
        title="Ghana (+233)"
        className={cn(
          inputVariants({ invalid: false }),
          "flex w-[4.5rem] shrink-0 items-center justify-center px-0 font-mono text-secondary-text lg:w-[4.75rem]",
        )}
      >
        {DEFAULT_DIAL_CODE}
      </span>
      <input
        ref={ref}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        value={value}
        onChange={(event) => onValueChange(formatAsYouType(event.target.value))}
        placeholder="24 551 7788"
        className={cn(inputVariants({ invalid: invalid ?? false }), "min-w-0 flex-1 font-mono tracking-wide")}
        {...props}
      />
    </div>
  );
});
