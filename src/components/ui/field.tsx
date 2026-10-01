"use client";

import { useId, type ReactNode } from "react";

import { cn } from "@/lib/cn";

export interface FieldRenderProps {
  id: string;
  "aria-describedby": string | undefined;
  "aria-invalid": true | undefined;
}

export interface FieldProps {
  label: string;
  /** Helper text under the control - hidden once there's an error. */
  hint?: ReactNode;
  error?: string;
  /** Right-aligned link beside the label, e.g. "Forgot password?". */
  action?: ReactNode;
  /** Secondary-coloured label - the quieter style the console dialogs use. */
  quiet?: boolean;
  className?: string;
  children: (props: FieldRenderProps) => ReactNode;
}

/**
 * Label + control + hint/error with the ids wired for screen readers. The
 * control is a render prop so any input can slot in without re-wiring aria.
 */
export function Field({ label, hint, error, action, quiet = false, className, children }: FieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const hasMessage = Boolean(error ?? hint);

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={id}
          className={cn("font-medium text-label", quiet ? "text-secondary-text" : "text-ink")}
        >
          {label}
        </label>
        {action}
      </div>

      {children({
        id,
        "aria-describedby": hasMessage ? messageId : undefined,
        "aria-invalid": error ? true : undefined,
      })}

      {hasMessage ? (
        <p
          id={messageId}
          className={cn("text-caption", error ? "text-danger" : "text-secondary-text")}
        >
          {error ?? hint}
        </p>
      ) : null}
    </div>
  );
}
