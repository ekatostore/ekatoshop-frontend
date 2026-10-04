"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { Wordmark } from "@/features/home/components/logo";
import { UserMenu } from "@/components/nav/user-menu";
import { cn } from "@/lib/cn";

import { nationalPhone } from "../campaign-math";
import type { CustomerMe } from "../customer-session";
import { NotificationBell } from "./notification-bell";

const NAV = [
  { label: "Live campaigns", href: "/live", match: (p: string) => p.startsWith("/live") },
  { label: "Categories", href: "/browse", match: (p: string) => p.startsWith("/browse") },
  { label: "How it works", href: "/how-it-works", match: (p: string) => p.startsWith("/how-it-works") },
  { label: "My orders", href: "/orders", match: (p: string) => p.startsWith("/orders") },
];

/** Pages that draw their own phone header (back bar, search bar, hero) - the shared one hides there below lg. */
const OWN_MOBILE_HEADER = /^\/(live$|support|browse|search|campaigns\/|checkout|requests|orders($|\/)|notifications$|account($|\/(profile|addresses|payments|notifications|refunds)))/;

/** Desktop: brand · nav · search · bell · avatar. Phones: brand bar on pages without their own header. */
export function ShopHeader({ me, unread = 0 }: { me: CustomerMe | null; unread?: number }) {
  const path = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const ownMobile = OWN_MOBILE_HEADER.test(path);

  return (
    <header className={cn("sticky top-0 z-40 border-border-hairline border-b bg-surface pt-safe", ownMobile && "hidden lg:block")}>
      <div className="mx-auto flex h-14 max-w-desktop-frame items-center gap-2 px-4 lg:h-[4.25rem] lg:gap-3 lg:px-6">
        <Link href="/" aria-label="Ekatostore home" className="text-ink text-title lg:mr-4">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => {
            const on = n.match(path);
            return (
              <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={cn("rounded-box px-2.5 py-1.5 text-body transition-colors hover:text-ink", on ? "font-semibold text-ink" : "text-secondary-text")}>
                {n.label}
              </Link>
            );
          })}
        </nav>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const term = q.trim();
            router.push(term ? `/search?q=${encodeURIComponent(term)}` : "/search");
          }}
          className="ml-auto hidden w-full max-w-xs lg:block"
        >
          <label className="flex h-10 items-center gap-2 rounded-btn border border-border bg-surface px-3 focus-within:border-accent">
            <Search className="size-4 text-muted" aria-hidden />
            <span className="sr-only">Search campaigns</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search laptops, appliances…" className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted" />
          </label>
        </form>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Link href="/search" aria-label="Search" className="grid size-10 place-items-center rounded-btn border border-border text-secondary-text lg:hidden">
            <Search className="size-4" aria-hidden />
          </Link>
          <NotificationBell unread={me ? unread : 0} className="border border-border text-secondary-text hover:text-ink" />
          {me ? (
            <UserMenu
              principal="customer"
              name={me.full_name || nationalPhone(me.phone)}
              avatarUrl={me.avatar_url ?? null}
              subtitle={nationalPhone(me.phone)}
              links={[
                { label: "Your account", href: "/account" },
                { label: "My orders", href: "/orders" },
                { label: "My requests", href: "/requests" },
                { label: "Help & support", href: "/support" },
              ]}
            />
          ) : (
            <Link href={`/login?next=${encodeURIComponent(path)}`} className="inline-flex h-10 items-center rounded-btn bg-primary px-4 font-semibold text-body text-primary-foreground">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
