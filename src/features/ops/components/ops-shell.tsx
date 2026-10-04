"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { LogoMark } from "@/features/home/components/logo";
import { GlobalSearch } from "@/features/search/components/global-search";
import { cn } from "@/lib/cn";
import { useUiStore } from "@/stores";

import { filterNav, OPS_NAV_GROUPS, type OpsNavCounts } from "../nav";
import { SideNav } from "./side-nav";
import { TopNav } from "./top-nav";

/**
 * Console frame:
 *   ≥ lg  fixed 10rem navy rail + sticky top bar + content
 *   < lg  top bar with a menu button; the rail becomes a slide-in drawer
 *
 * Drawer state lives in the UI store so the header button, scrim and links all
 * act on one source of truth; route changes close it automatically. Only
 * serializable props cross in from the server layout.
 */
export function OpsShell({
  name,
  avatarUrl,
  subtitle,
  areas,
  isSuperuser,
  counts,
  children,
}: {
  name: string;
  avatarUrl?: string | null;
  subtitle?: string;
  areas: string[];
  isSuperuser: boolean;
  counts?: OpsNavCounts;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const drawerOpen = useUiStore((s) => s.drawerOpen);
  const closeDrawer = useUiStore((s) => s.closeDrawer);
  const setLastOpsArea = useUiStore((s) => s.setLastOpsArea);

  useEffect(() => {
    closeDrawer();
    setLastOpsArea(pathname);
  }, [pathname, closeDrawer, setLastOpsArea]);

  // Lock page scroll behind the open drawer on phones.
  useEffect(() => {
    if (!drawerOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [drawerOpen]);

  const groups = filterNav(OPS_NAV_GROUPS, areas, isSuperuser);

  const brand = (
    <Link
      href="/ops"
      aria-label="Ekatostore Ops home"
      className="inline-flex items-center gap-2 rounded-input px-3 text-title font-bold text-on-solid focus-visible:outline-on-solid/60"
    >
      <LogoMark className="size-[1.375rem] shrink-0" />
      <span>
        <span className="text-[#f2b234]">Ekato</span>store
      </span>
    </Link>
  );

  return (
    <div className="min-h-dvh bg-background-desktop lg:grid lg:grid-cols-[theme(width.sidebar)_minmax(0,1fr)] print:block print:bg-surface">
      {/* Desktop rail */}
      <aside className="hide-scrollbar sticky top-0 hidden h-dvh flex-col gap-5 overflow-y-auto bg-nav px-1.5 pt-4.5 pb-6 lg:flex print:hidden">
        {brand}
        <SideNav groups={groups} counts={counts} />
      </aside>

      {/* Main column */}
      <div className="flex min-h-dvh min-w-0 flex-col overflow-x-clip">
        <TopNav name={name} avatarUrl={avatarUrl} subtitle={subtitle} />
        <main className="mx-auto w-full max-w-console-frame min-w-0 flex-1 overflow-x-clip px-3 py-4 sm:px-5 sm:py-5">
          {children}
        </main>
      </div>

      <GlobalSearch />

      {/* Mobile / tablet drawer */}
      <div
        className={cn("lg:hidden", drawerOpen ? "pointer-events-auto" : "pointer-events-none")}
        aria-hidden={!drawerOpen}
      >
        <div
          className={cn(
            "fixed inset-0 z-40 bg-ink/40 transition-opacity duration-200",
            drawerOpen ? "opacity-100" : "opacity-0",
          )}
          onClick={closeDrawer}
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
          className={cn(
            "fixed inset-y-0 left-0 z-50 flex w-64 max-w-[82vw] flex-col gap-5 overflow-y-auto bg-nav px-2 pb-6",
            "pt-[calc(env(safe-area-inset-top)+1rem)] transition-transform duration-200 ease-out",
            drawerOpen ? "translate-x-0" : "-translate-x-full",
          )}
          inert={!drawerOpen}
        >
          <div className="flex items-center justify-between pr-1">
            {brand}
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Close menu"
              className="grid size-9 place-items-center rounded-btn-desktop text-nav-fg transition-colors hover:bg-nav-hover hover:text-on-solid"
            >
              <X className="size-5" />
            </button>
          </div>
          <SideNav groups={groups} counts={counts} onNavigate={closeDrawer} />
        </aside>
      </div>
    </div>
  );
}
