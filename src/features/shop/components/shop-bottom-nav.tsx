"use client";

import { User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/cn";

import { type GlyphKey, NavGlyph } from "./nav-glyphs";

/** Screens with their own bottom action (join bar, pay button) or a focused flow hide the tab bar. */
const HIDE = /^\/(campaigns\/|checkout|orders\/[^/]+|requests\/new|support\/(?!help\/|pick)[^/]+|account\/refunds\/[^/]+\/destination)/;

type TabKey = GlyphKey | "account";

export const TABS: { key: TabKey; href: string; label: string }[] = [
  { key: "home", href: "/", label: "Home" },
  { key: "live", href: "/live", label: "Live" },
  { key: "browse", href: "/browse", label: "Browse" },
  { key: "orders", href: "/orders", label: "Orders" },
  { key: "account", href: "/account", label: "Account" },
];

const under = (path: string, ...roots: string[]) => roots.some((r) => path === r || path.startsWith(`${r}/`));

/** Which tab a page belongs to - a tab stays lit across its whole section (Browse -> category pages, Account -> saved, requests...). */
export function activeTab(path: string): TabKey | null {
  if (path === "/") return "home";
  if (under(path, "/live")) return "live";
  if (under(path, "/browse", "/categories", "/search")) return "browse";
  if (under(path, "/orders")) return "orders";
  if (under(path, "/account", "/saved", "/requests", "/notifications")) return "account";
  return null;
}

export function shouldHide(path: string): boolean {
  return HIDE.test(path);
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

/**
 * Phone tab bar (design: floating glass bar). Inset from the edges with a
 * frosted background; a pill in brand colours slides to the active tab (navy +
 * gold in light, gold + navy in dark - see --c-tab-* in globals.css); the
 * active icon fills. Signals: a green dot on Live while group buys are open, a
 * count on Orders, the buyer's photo on Account. Hidden on desktop.
 */
export function ShopBottomNav({
  me = null,
  openOrders = 0,
  live = false,
}: {
  me?: { full_name: string; avatar_url?: string | null } | null;
  openOrders?: number;
  live?: boolean;
}) {
  const path = usePathname() ?? "/";
  if (shouldHide(path)) return null;
  const active = activeTab(path);
  const index = active ? TABS.findIndex((t) => t.key === active) : -1;
  const pillShown = index >= 0 && active !== "account";

  return (
    <nav
      aria-label="Main"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:hidden"
    >
      <div className="pointer-events-auto relative mx-auto flex h-[4.375rem] max-w-md rounded-[1.625rem] border border-border-card bg-surface/80 px-1.5 shadow-[var(--c-tab-shadow)] backdrop-blur-xl backdrop-saturate-150">
        {/* The sliding pill: one element, moved to the active tab. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-1.5 w-[calc((100%-0.75rem)/5)] transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none"
          style={{ transform: `translateX(${Math.max(index, 0) * 100}%)`, opacity: pillShown ? 1 : 0 }}
        >
          <span className="absolute top-2.5 left-1/2 h-8 w-14 -translate-x-1/2 rounded-full bg-[var(--c-tab-pill)]" />
        </span>

        {TABS.map((tab) => {
          const on = tab.key === active;
          const signal =
            tab.key === "live" && live ? ", group buys open now" : tab.key === "orders" && openOrders > 0 ? `, ${openOrders} open` : "";
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={on ? "page" : undefined}
              aria-label={`${tab.label}${signal}`}
              className="relative z-[1] flex min-h-12 flex-1 flex-col items-center gap-1 rounded-2xl pt-2.5 outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span
                className={cn(
                  "relative grid h-8 w-14 place-items-center transition-colors duration-300",
                  // Account has no pill (photo ring instead), so its active colour is the pill's own.
                  on ? (tab.key === "account" ? "text-[var(--c-tab-pill)]" : "text-[var(--c-tab-pill-fg)]") : "text-secondary-text",
                )}
              >
                {tab.key === "account" ? (
                  <AccountGlyph me={me} on={on} />
                ) : (
                  <NavGlyph name={tab.key} active={on} />
                )}
                {tab.key === "live" && live ? (
                  <span aria-hidden className="absolute top-1 right-3 size-2 rounded-full bg-[#22c55e] ring-2 ring-surface">
                    <span className="absolute inset-0 animate-ping rounded-full bg-[#22c55e] opacity-60 motion-reduce:animate-none" />
                  </span>
                ) : null}
                {tab.key === "orders" && openOrders > 0 ? (
                  <span aria-hidden className="absolute -top-1 right-1.5 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-[#ef4444] px-1 font-bold text-[0.625rem] text-white ring-2 ring-surface">
                    {openOrders > 99 ? "99+" : openOrders}
                  </span>
                ) : null}
              </span>
              <span
                className={cn(
                  "text-[0.6875rem] leading-none tracking-[0.01em] transition-colors duration-300",
                  on ? "font-bold text-[var(--c-tab-label)]" : "font-medium text-secondary-text",
                )}
              >
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** The buyer's photo (initials without one, a person icon when signed out); ringed in the pill colour when active. */
function AccountGlyph({ me, on }: { me: { full_name: string; avatar_url?: string | null } | null; on: boolean }) {
  const ring = on ? "ring-2 ring-[var(--c-tab-pill)]" : "ring-1 ring-border-card";
  if (!me) return <User className="size-6" strokeWidth={1.75} aria-hidden />;
  if (me.avatar_url) {
    // eslint-disable-next-line @next/next/no-img-element -- a 26px avatar from Cloudinary (already resized) or Google; next/image would re-process it and reject non-whitelisted hosts.
    return <img src={me.avatar_url} alt="" className={cn("size-[1.625rem] rounded-full object-cover", ring)} />;
  }
  return (
    <span className={cn("grid size-[1.625rem] place-items-center rounded-full bg-background-modal font-bold text-[0.625rem] text-ink", ring)}>
      {initials(me.full_name) || <User className="size-4" aria-hidden />}
    </span>
  );
}
