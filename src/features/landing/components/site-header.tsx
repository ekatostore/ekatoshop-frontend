"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Avatar } from "@/components/ui";
import { Wordmark } from "@/features/home/components/logo";
import type { CustomerMe } from "@/features/shop/customer-session";
import { NotificationBell } from "@/features/shop/components/notification-bell";
import { cn } from "@/lib/cn";

const NAV = [
  { label: "Live group buys", href: "/live" },
  { label: "Categories", href: "/browse" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Questions", href: "/#questions" },
];

/** Solid on the page colour at the top; frosted glass once the page scrolls under it. */
export function SiteHeader({ me, unread = 0 }: { me: CustomerMe | null; unread?: number }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b pt-safe transition-[background-color,border-color] duration-200",
        scrolled ? "border-lp-border bg-lp-glass backdrop-blur-xl backdrop-saturate-150" : "border-transparent bg-lp-bg",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center gap-6 px-5 sm:px-8">
        <Link href="/" aria-label="Ekatostore home" className="shrink-0 rounded-md text-[15px] text-lp-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill focus-visible:ring-offset-4 focus-visible:ring-offset-lp-bg">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-md px-3 py-2 text-[14px] text-lp-muted transition-colors hover:bg-lp-raised hover:text-lp-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/search"
            aria-label="Search products"
            className="grid size-10 place-items-center rounded-[10px] border border-lp-border text-lp-muted transition-colors hover:border-lp-border-strong hover:text-lp-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill"
          >
            <Search className="size-4" aria-hidden />
          </Link>
          {me ? (
            <>
              <NotificationBell unread={unread} className="size-10 rounded-[10px] border border-lp-border text-lp-muted hover:text-lp-ink" />
              <Link href="/account" aria-label="Your account" className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill focus-visible:ring-offset-2 focus-visible:ring-offset-lp-bg">
                <Avatar name={me.full_name} src={me.avatar_url} className="size-10 bg-lp-ink font-semibold text-[12px] text-lp-bg" />
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className="hidden h-10 items-center rounded-[10px] px-3.5 font-medium text-[14px] text-lp-ink hover:bg-lp-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill sm:inline-flex">
                Sign in
              </Link>
              <Link href="/signup" data-umami-event="Landing CTA" data-umami-event-place="header-signup" className="inline-flex h-10 items-center rounded-[10px] bg-lp-ink px-4 font-semibold text-[14px] text-lp-bg hover:bg-lp-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill focus-visible:ring-offset-2 focus-visible:ring-offset-lp-bg">
                Create account
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
