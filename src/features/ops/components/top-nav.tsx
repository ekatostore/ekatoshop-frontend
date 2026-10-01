"use client";

import { Menu as MenuIcon, Search } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";

import { UserMenu } from "@/components/nav/user-menu";
import { NotificationBell } from "@/features/staff-alerts/components/notification-bell";
import { cn } from "@/lib/cn";
import { useUiStore } from "@/stores";

import { navTrail } from "../nav";
import { PAGE_BAR_ACTIONS_ID, PAGE_BAR_TITLE_ID } from "./page-bar";

/**
 * Console top bar: [≡ on mobile] [page title slot] ········ [search] [page actions slot] [bell] [account].
 * The theme control lives in the account menu's Appearance row, not here.
 * Search is a button that opens the ⌘K palette (GlobalSearch covers campaigns,
 * orders, customers, SKUs…); it collapses to an icon below `md`.
 */
export function TopNav({ name, avatarUrl, subtitle }: { name: string; avatarUrl?: string | null; subtitle?: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const openDrawer = useUiStore((s) => s.openDrawer);
  const openSearch = useUiStore((s) => s.toggleCommand);
  const hasPageBar = useUiStore((s) => s.pageBars > 0);
  const compact = useUiStore((s) => s.compactSearch);
  const trail = navTrail(pathname, params);

  return (
    <header className="sticky top-0 z-30 w-full min-w-0 max-w-full border-b border-border bg-surface pt-safe print:hidden">
      {/* min-w-0: every child shrinks (the title truncates) - the bar can never be wider than the screen. */}
      <div className="flex h-12 min-w-0 items-center gap-2 px-3 sm:gap-3 sm:px-5">
        <button
          type="button"
          onClick={openDrawer}
          aria-label="Open menu"
          className="grid size-9 shrink-0 place-items-center rounded-btn-desktop text-secondary-text transition-colors hover:bg-background-modal hover:text-ink lg:hidden"
        >
          <MenuIcon className="size-5" />
        </button>

        {/* Page-supplied title (OpsPageBar) - falls back to the nav breadcrumb. */}
        <div className="flex min-w-0 flex-1 items-center">
          <div id={PAGE_BAR_TITLE_ID} className="contents" />
          {!hasPageBar && trail.length > 0 ? (
            <p className="truncate text-body text-secondary-text">
              {trail.map((part, i) => (
                <span key={part} className={i === trail.length - 1 ? "font-semibold text-ink" : undefined}>
                  {i > 0 ? <span className="mx-1.5 text-muted">/</span> : null}
                  {part}
                </span>
              ))}
            </p>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => openSearch(true)}
          className={cn(
            "hidden h-[30px] w-48 shrink-0 items-center gap-2 rounded-input border border-border bg-surface px-2.5 text-left text-body-sm text-muted transition-colors duration-150 hover:border-secondary-text/40 hover:text-secondary-text xl:w-[196px]",
            compact ? "2xl:flex" : "md:flex",
          )}
        >
          <Search className="size-3.5 shrink-0" />
          <span className="flex-1 truncate">Search campaigns…</span>
          <kbd className="hidden rounded-input-sm border border-border-hairline px-1 font-mono text-[10px] text-muted xl:inline">
            ⌘K
          </kbd>
        </button>
        <button
          type="button"
          onClick={() => openSearch(true)}
          aria-label="Search"
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-btn-desktop text-secondary-text transition-colors hover:bg-background-modal hover:text-ink",
            compact ? "2xl:hidden" : "md:hidden",
          )}
        >
          <Search className="size-[18px]" />
        </button>

        <div id={PAGE_BAR_ACTIONS_ID} className="flex shrink-0 items-center gap-2 empty:hidden" />

        <NotificationBell />

        <UserMenu
          principal="staff"
          name={name}
          avatarUrl={avatarUrl}
          subtitle={subtitle}
          compactTrigger
          links={[{ label: "My account & security", href: "/ops/account" }]}
        />
      </div>
    </header>
  );
}
