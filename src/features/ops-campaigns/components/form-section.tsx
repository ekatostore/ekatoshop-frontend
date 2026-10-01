import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * A titled card section for campaign forms (create and edit) - the console's
 * standard surface: card radius, card border, surface background.
 */
export function FormSection({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  /** One line under the title explaining what the section controls. */
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-card border border-border-card bg-surface p-4 sm:px-4.5 sm:py-4", className)}>
      <div className="mb-3.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold text-title text-ink">{title}</h2>
          {description ? <p className="mt-0.5 text-caption text-secondary-text">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
