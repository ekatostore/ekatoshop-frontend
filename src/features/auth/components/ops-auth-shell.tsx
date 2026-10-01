import Link from "next/link";
import type { ReactNode } from "react";

import { Wordmark } from "@/features/home/components/logo";

/**
 * Staff auth content: the wordmark marked "Operations", so a staff member never
 * wonders which door they're at, then the heading, the form and a footer.
 */
export function OpsAuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-5">
        <Link href="/ops" className="flex w-fit items-center gap-2.5 rounded-md text-[15px] text-lp-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill">
          <Wordmark />
          <span className="rounded-full border border-lp-border bg-lp-raised px-2 py-0.5 font-medium text-[12px] text-lp-muted">Operations</span>
        </Link>
        <div className="flex flex-col gap-2">
          <h1 className="text-balance font-semibold text-[26px] text-lp-ink leading-[32px] tracking-[-0.02em]">{title}</h1>
          {subtitle ? <p className="text-pretty text-[15px] text-lp-muted leading-[22px]">{subtitle}</p> : null}
        </div>
      </div>

      {children}

      {footer ? <p className="text-center text-[15px] text-lp-muted">{footer}</p> : null}
    </div>
  );
}
