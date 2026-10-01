import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** The default surface for app content - white, hairline border, soft radius. */
export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-card border border-border-card bg-surface", className)}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  action,
  className,
}: {
  title: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-border-hairline border-b px-4 py-3",
        className,
      )}
    >
      <h3 className="font-semibold text-title text-ink">{title}</h3>
      {action}
    </div>
  );
}

export function CardBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("p-4", className)}>{children}</div>;
}

export function CardFooter({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("border-border-hairline border-t px-4 py-3", className)}>{children}</div>
  );
}
