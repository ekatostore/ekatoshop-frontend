"use client";

import { forwardRef, useState, type InputHTMLAttributes } from "react";

import { assessPassword, STAFF_PASSWORD_POLICY, type PasswordPolicy, type PasswordStrength } from "@/lib/auth/password";
import { cn } from "@/lib/cn";

import { inputVariants } from "./variants";

export interface PasswordInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size" | "value"> {
  /** Controlled value - required when showStrength or showRules is on. */
  value?: string;
  invalid?: boolean;
  /** Strength word beside the Show toggle (screens 03, 04, 38). */
  showStrength?: boolean;
  /** Tick-list of the rules (screens 03, 42). */
  showRules?: boolean;
  /** Whose rules - staff by default; customer screens pass the backend's policy. */
  policy?: PasswordPolicy;
}

const STRENGTH_STYLES: Record<PasswordStrength, { text: string; bar: string; width: string }> = {
  empty: { text: "text-muted", bar: "bg-border", width: "w-0" },
  weak: { text: "text-danger", bar: "bg-signal-bad", width: "w-1/4" },
  fair: { text: "text-callout-warn-fg", bar: "bg-callout-warn-fg", width: "w-2/4" },
  good: { text: "text-pill-good-fg", bar: "bg-progress-complete", width: "w-3/5" },
  strong: { text: "text-pill-good-fg", bar: "bg-progress-complete", width: "w-[85%]" },
};

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput(
    { className, value = "", invalid, showStrength = false, showRules = false, policy = STAFF_PASSWORD_POLICY, ...props },
    ref,
  ) {
    const [revealed, setRevealed] = useState(false);
    const assessment = assessPassword(value, policy);
    const strength = STRENGTH_STYLES[assessment.strength];

    return (
      <div className="flex flex-col gap-1.5">
        <div className="relative">
          <input
            ref={ref}
            type={revealed ? "text" : "password"}
            value={value}
            className={cn(inputVariants({ invalid: invalid ?? false }), "pr-16", className)}
            {...props}
          />
          <button
            type="button"
            onClick={() => setRevealed((current) => !current)}
            className="absolute inset-y-0 right-3 font-semibold text-accent text-label hover:underline focus-visible:outline-2 focus-visible:outline-accent"
            aria-pressed={revealed}
          >
            {revealed ? "Hide" : "Show"}
          </button>
        </div>

        {showStrength && value.length > 0 ? (
          <div className="flex flex-col gap-1" aria-live="polite">
            <div className="h-1.5 overflow-hidden rounded-chip bg-progress-track">
              <div className={cn("h-full rounded-chip transition-[width] duration-300", strength.bar, strength.width)} />
            </div>
            <span className={cn("font-medium text-caption", strength.text)}>
              <span className="sr-only">Password strength: </span>
              {assessment.label}
            </span>
          </div>
        ) : null}

        {showRules ? (
          <ul className="flex flex-col gap-1 rounded-box bg-surface/70 px-3 py-2.5 ring-1 ring-border-hairline">
            {assessment.rules.map((rule) => {
              const passed = assessment.passed[rule.id];
              return (
                <li
                  key={rule.id}
                  className={cn(
                    "flex items-center gap-1.5 text-body",
                    passed ? "text-pill-good-fg" : "text-secondary-text",
                  )}
                >
                  <span aria-hidden className="font-mono">
                    {passed ? "✓" : "◻"}
                  </span>
                  {rule.label}
                  <span className="sr-only">{passed ? " - done" : " - not yet"}</span>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    );
  },
);
