"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Avatar } from "@/components/ui";
import type { CustomerMe } from "@/features/shop/customer-session";
import { NotificationBell } from "@/features/shop/components/notification-bell";
import { cn } from "@/lib/cn";

import { Wordmark } from "./logo";
import { Kbd } from "./ui";

const NAV = [
  { label: "Live group buys", href: "/live" },
  { label: "Categories", href: "/browse" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "FAQ", href: "/#questions" },
];

/**
 * The bar's colour, set inline so it can never be missing: the homepage ground,
 * falling back to the app's own ground if the homepage tokens aren't loaded.
 */
const SOLID = "var(--h-bg, var(--c-bg-mobile, #f5f6f8))";

/**
 * The homepage's own header. Fully opaque and above everything (z-50, its own
 * stacking context), so content always passes beneath it; once the page
 * scrolls, a short fade in the bar's colour lets content ease out underneath.
 */
export function HomeHeader({ me, unread = 0 }: { me: CustomerMe | null; unread?: number }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="sticky top-0 isolate z-50 pt-safe" style={{ backgroundColor: SOLID }}>
      <div className="mx-auto flex h-14 max-w-desktop-frame items-center gap-6 px-5 lg:h-16 lg:px-6">
        <Link
          href="/"
          aria-label="Ekatostore home"
          className="text-home-fg focus-visible:outline-home-accent shrink-0 rounded-md text-[15px] focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-0.5 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="text-home-muted hover:bg-home-raised hover:text-home-fg rounded-md px-3 py-1.5 text-[13.5px] transition-colors"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/search"
            aria-label="Search products"
            aria-keyshortcuts="/"
            className="border-home-border text-home-muted hover:border-home-border-strong hover:text-home-fg grid size-9 place-items-center rounded-lg border transition-colors lg:flex lg:h-9 lg:w-auto lg:gap-2.5 lg:pr-1.5 lg:pl-3"
          >
            <Search className="size-4" aria-hidden />
            <span className="hidden text-[13px] lg:inline">Search</span>
            <span className="hidden lg:inline-flex">
              <Kbd>/</Kbd>
            </span>
          </Link>
          {me ? (
            <>
              <NotificationBell
                unread={unread}
                className="border-home-border text-home-muted hover:text-home-fg size-9 rounded-lg border"
              />
              <Link
                href="/account"
                aria-label="Your account"
                className="focus-visible:ring-offset-home-bg rounded-full focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                <Avatar
                  name={me.full_name}
                  src={me.avatar_url}
                  className="bg-home-fg text-home-bg size-9 font-mono text-[11px] font-medium"
                />
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-home-muted hover:text-home-fg hidden rounded-md px-3 py-1.5 text-[13.5px] transition-colors sm:inline-flex"
              >
                Sign in
              </Link>
              <Link
                href="/live"
                className="bg-home-fg text-home-bg hover:bg-home-fg/85 inline-flex h-9 items-center rounded-lg px-3.5 text-[13.5px] font-medium tracking-[-0.01em] transition-colors"
              >
                <span className="sm:hidden">Browse</span>
                <span className="hidden sm:inline">Browse group buys</span>
              </Link>
            </>
          )}
        </div>
      </div>
      {/* Once scrolled, content eases out under the bar instead of being cut by a hard line. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-0 top-full h-6 transition-opacity duration-200",
          scrolled ? "opacity-100" : "opacity-0",
        )}
        style={{ backgroundImage: `linear-gradient(to bottom, ${SOLID}, transparent)` }}
      />
    </header>
  );
}
