import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * Phone layout for console tables. Wide tables stay as tables from `md` up;
 * below that each row becomes a compact card: a title line with a trailing
 * figure, a status, and one or two meta lines. Pair a `MobileRows` (md:hidden)
 * with the table (hidden md:block) on each screen.
 */
export function MobileRows({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ul className={cn("flex flex-col overflow-hidden rounded-card border border-border-card bg-surface md:hidden", className)}>
      {children}
    </ul>
  );
}

export function MobileRow({
  title,
  trailing,
  status,
  meta,
  href,
  leading,
  selected,
  onClick,
}: {
  title: ReactNode;
  trailing?: ReactNode;
  status?: ReactNode;
  meta?: ReactNode;
  href?: string;
  leading?: ReactNode;
  selected?: boolean;
  onClick?: () => void;
}) {
  const body = (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 truncate font-semibold text-body-lg text-ink">{title}</span>
        {trailing ? <span className="shrink-0 font-mono text-body text-ink">{trailing}</span> : null}
      </div>
      {meta ? <div className="text-caption text-secondary-text">{meta}</div> : null}
      {status ? <div className="flex flex-wrap items-center gap-1.5">{status}</div> : null}
    </div>
  );
  const rowClass = cn(
    "flex w-full items-start gap-3 px-4 py-3 text-left",
    selected ? "bg-accent/5" : "hover:bg-table-head",
  );
  return (
    <li className="border-border-hairline border-b last:border-0">
      {href ? (
        <Link href={href} className={rowClass}>
          {leading}
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={rowClass}>
          {leading}
          {body}
        </button>
      ) : (
        <div className={rowClass}>
          {leading}
          {body}
        </div>
      )}
    </li>
  );
}
