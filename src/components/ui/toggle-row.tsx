"use client";

import { useId, type ReactNode } from "react";

import { cn } from "@/lib/cn";

import { Switch } from "./switch";

/**
 * Green switch with a title and a one-line explanation - "Send each buyer
 * their delivery window · Uses the delivery_today template." The whole row is
 * the hit target; the switch is still the element screen readers land on.
 */
export function ToggleRow({
  checked,
  onCheckedChange,
  title,
  hint,
  disabled,
  className,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  title: ReactNode;
  hint?: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        tone="success"
        labelledBy={`${id}-title`}
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span
          id={`${id}-title`}
          className="cursor-pointer font-semibold text-body-lg text-ink"
          onClick={() => {
            if (!disabled) onCheckedChange(!checked);
          }}
        >
          {title}
        </span>
        {hint ? <span className="text-caption text-secondary-text">{hint}</span> : null}
      </div>
    </div>
  );
}
