"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { cn } from "@/lib/cn";

import { resolveActiveHref, type NavBadgeTone, type OpsNavCounts, type OpsNavGroup } from "../nav";

const BADGE_TONE: Record<NavBadgeTone, string> = {
  good: "bg-signal-good text-on-solid",
  bad: "bg-signal-bad text-on-solid",
  neutral: "bg-on-solid/15 text-nav-active-fg",
};

/**
 * The dark console rail. Text-only rows (as designed), grouped under small
 * section labels, with attention badges. Exactly one row is active - the most
 * specific match for path *and* query (see `resolveActiveHref`).
 */
export function SideNav({
  groups,
  counts,
  onNavigate,
  className,
}: {
  groups: OpsNavGroup[];
  counts?: OpsNavCounts;
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const activeHref = resolveActiveHref(
    groups.flatMap((g) => g.items),
    pathname,
    params,
  );

  return (
    <nav aria-label="Console" className={cn("flex flex-col gap-3.5", className)}>
      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-px">
          <p className="px-3 pb-1 text-[10px] leading-3.5 font-semibold tracking-[0.08em] text-nav-muted uppercase italic">
            {group.label}
          </p>
          {group.items.map((item) => {
            const active = item.href === activeHref;
            const count = item.badge ? counts?.[item.badge] : undefined;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex items-center gap-2 rounded-input px-3 py-[4.5px]",
                  "transition-[background-color,color] duration-150 ease-out",
                  "focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-on-solid/60",
                  active
                    ? "bg-nav-active font-semibold text-nav-active-fg"
                    : "text-nav-fg hover:bg-nav-hover hover:text-nav-active-fg",
                )}
              >
                <span className="flex-1 truncate">{item.label}</span>
                {count && count > 0 ? (
                  <span
                    className={cn(
                      "inline-grid h-4.5 min-w-4.5 place-items-center rounded-full px-1 font-semibold tabular-nums",
                      BADGE_TONE[item.badgeTone ?? "neutral"],
                    )}
                    aria-label={`${count} need attention`}
                  >
                    {count > 99 ? "99+" : count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
