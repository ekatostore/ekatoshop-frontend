import type { ComponentType, ReactNode } from "react";

import { cn } from "@/lib/cn";

/** The "nothing here yet" panel - no saved items, no orders, empty search. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ComponentType<{ className?: string }>;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-card border border-border-card border-dashed bg-surface px-6 py-12 text-center",
        className,
      )}
    >
      {Icon ? (
        <span className="grid size-11 place-items-center rounded-full bg-background-modal text-muted">
          <Icon className="size-5" />
        </span>
      ) : null}
      <div className="flex flex-col gap-1">
        <p className="font-semibold text-title text-ink">{title}</p>
        {description ? (
          <p className="max-w-sm text-body text-secondary-text">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
