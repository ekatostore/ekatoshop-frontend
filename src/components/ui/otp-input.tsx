"use client";

import { OTPInput, type SlotProps } from "input-otp";
import { forwardRef } from "react";

import { cn } from "@/lib/cn";

export interface OtpInputProps {
  value: string;
  onValueChange: (value: string) => void;
  /** Fires when the last digit lands - auto-submit without a tap. */
  onComplete?: (value: string) => void;
  length?: number;
  invalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
}

function Slot({ char, isActive, hasFakeCaret, invalid }: SlotProps & { invalid: boolean }) {
  return (
    <div
      className={cn(
        "relative grid aspect-square min-w-0 max-w-14 flex-1 place-items-center rounded-btn border bg-surface",
        "font-mono font-semibold text-display transition-colors lg:text-heading",
        invalid
          ? "border-2 border-danger text-danger"
          : isActive
            ? "border-2 border-accent text-ink"
            : "border-border text-ink",
      )}
    >
      {char}
      {hasFakeCaret ? (
        <span aria-hidden className="h-6 w-px bg-ink motion-safe:animate-pulse" />
      ) : null}
    </div>
  );
}

/**
 * SMS code entry. `autocomplete="one-time-code"` lets iOS and Android fill it
 * from the notification, and the numeric keypad opens by default.
 */
export const OtpInput = forwardRef<HTMLInputElement, OtpInputProps>(function OtpInput(
  { value, onValueChange, onComplete, length = 6, invalid = false, disabled = false, autoFocus = false, className },
  ref,
) {
  return (
    <OTPInput
      ref={ref}
      value={value}
      onChange={onValueChange}
      onComplete={onComplete}
      maxLength={length}
      disabled={disabled}
      autoFocus={autoFocus}
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="one-time-code"
      aria-label={`${length}-digit verification code`}
      aria-invalid={invalid || undefined}
      containerClassName={cn(
        // Fluid: six cells share the width, capped at 56px each - fits a 320px phone.
        "flex w-full max-w-[23rem] items-center gap-2 sm:gap-2.5",
        invalid && "motion-safe:animate-shake-x",
        disabled && "opacity-50",
        className,
      )}
      render={({ slots }) => (
        <>
          {slots.map((slot, index) => (
            <Slot key={index} {...slot} invalid={invalid} />
          ))}
        </>
      )}
    />
  );
});
