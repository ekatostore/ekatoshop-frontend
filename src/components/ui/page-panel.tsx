import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * The console page frame the finance and fulfilment designs share: a white
 * card with a title (and optional one-line subtitle) plus actions, over a
 * grey body. Actions wrap under the title on a phone.
 */
export function PagePanel({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("overflow-hidden rounded-card border border-border-card bg-surface", className)}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-border-hairline border-b px-4 py-4 sm:px-6">
        <div className="min-w-0">
          <h1 className="font-bold text-heading text-ink">{title}</h1>
          {description ? <p className="text-body text-secondary-text">{description}</p> : null}
        </div>
        {actions ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{actions}</div> : null}
      </header>
      <div className={cn("flex flex-col gap-4 bg-background-desktop p-3 sm:p-6", bodyClassName)}>{children}</div>
    </section>
  );
}
