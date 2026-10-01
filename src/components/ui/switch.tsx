"use client";

import { cn } from "@/lib/cn";

/** On/off toggle for settings. A real <button role="switch"> - keyboard-native. */
export function Switch({
  checked,
  onCheckedChange,
  disabled,
  label,
  labelledBy,
  tone = "accent",
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  /** id of a visible label, when there is one (preferred over `label`). */
  labelledBy?: string;
  /** `success` = the green "on" state from the campaign designs. */
  tone?: "accent" | "success";
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        checked ? (tone === "success" ? "bg-toggle-on" : "bg-accent") : "bg-toggle-off",
        disabled && "opacity-50",
      )}
    >
      <span
        className={cn(
          "inline-block size-5 rounded-full bg-surface shadow-sm transition-transform",
          checked ? "translate-x-[18px]" : "translate-x-0.5",
        )}
      />
    </button>
  );
}
