import type { ComponentType, ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Headline metric for dashboards. `value` is pre-formatted (money stays a string). */
export function Stat({
  label,
  value,
  hint,
  icon: Icon,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ComponentType<{ className?: string }>;
  className?: string;
}) {
  return (
    <div className={cn("rounded-card border border-border-card bg-surface p-4", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-label text-secondary-text">{label}</span>
        {Icon ? <Icon className="size-4 text-muted" /> : null}
      </div>
      <p className="mt-1.5 font-semibold text-display-lg text-ink tabular-nums">{value}</p>
      {hint ? <p className="mt-0.5 text-caption text-secondary-text">{hint}</p> : null}
    </div>
  );
}
