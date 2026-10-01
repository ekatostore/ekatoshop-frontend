"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";

import { CountBadge } from "@/components/ui";
import { cn } from "@/lib/cn";

type Icon = ComponentType<{ className?: string }>;

function useActive(href: string, exact: boolean): boolean {
  const pathname = usePathname();
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

/** Sidebar row - icon + label, filled when active. Used by the ops console. */
export function NavItem({
  href,
  label,
  icon: Icon,
  badge,
  exact = false,
}: {
  href: string;
  label: string;
  icon: Icon;
  badge?: number;
  exact?: boolean;
}) {
  const active = useActive(href, exact);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-box px-2.5 py-2 text-body font-medium transition-colors",
        active ? "bg-accent/10 text-accent" : "text-secondary-text hover:bg-background-modal hover:text-ink",
      )}
    >
      <Icon className="size-4.5 shrink-0" />
      <span className="flex-1 truncate">{label}</span>
      {badge ? <CountBadge count={badge} /> : null}
    </Link>
  );
}

/** Bottom-bar cell - stacked icon over label, for the customer app on mobile. */
export function TabBarItem({
  href,
  label,
  icon: Icon,
  badge,
  exact = false,
}: {
  href: string;
  label: string;
  icon: Icon;
  badge?: number;
  exact?: boolean;
}) {
  const active = useActive(href, exact);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex flex-1 flex-col items-center gap-0.5 py-1.5 text-caption",
        active ? "text-accent" : "text-secondary-text",
      )}
    >
      <span className="relative">
        <Icon className="size-6" />
        {badge ? <CountBadge count={badge} className="absolute -top-1.5 -right-2" /> : null}
      </span>
      <span className="font-medium">{label}</span>
    </Link>
  );
}
