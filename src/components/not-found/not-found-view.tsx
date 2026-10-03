import { Boxes, HelpCircle, LayoutDashboard, LayoutGrid, LifeBuoy, Megaphone, Package, Radio, Search, ShoppingBag } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

import { BackButton } from "./back-button";

export type NotFoundVariant = "site" | "shop" | "ops";

type QuickLink = { href: string; label: string; hint: string; icon: ReactNode };

const ICON = "size-5";
const SHOP_LINKS: QuickLink[] = [
  { href: "/live", label: "Live group buys", hint: "Join before they close", icon: <Radio className={ICON} aria-hidden /> },
  { href: "/browse", label: "Browse by category", hint: "Phones, laptops, appliances", icon: <LayoutGrid className={ICON} aria-hidden /> },
  { href: "/how-it-works", label: "How it works", hint: "Import prices, duty included", icon: <HelpCircle className={ICON} aria-hidden /> },
  { href: "/orders", label: "My orders", hint: "Track what you’ve joined", icon: <Package className={ICON} aria-hidden /> },
  { href: "/support", label: "Help & support", hint: "Chat with our team", icon: <LifeBuoy className={ICON} aria-hidden /> },
];
const OPS_LINKS: QuickLink[] = [
  { href: "/ops", label: "Dashboard", hint: "Today at a glance", icon: <LayoutDashboard className={ICON} aria-hidden /> },
  { href: "/ops/campaigns", label: "Campaigns", hint: "Group buys and drafts", icon: <Megaphone className={ICON} aria-hidden /> },
  { href: "/ops/orders", label: "Orders", hint: "Buyers and payments", icon: <ShoppingBag className={ICON} aria-hidden /> },
  { href: "/ops/catalog", label: "Catalog", hint: "Products and suppliers", icon: <Boxes className={ICON} aria-hidden /> },
  { href: "/ops/support", label: "Support", hint: "Buyer conversations", icon: <LifeBuoy className={ICON} aria-hidden /> },
];

const COPY: Record<NotFoundVariant, { title: string; body: string }> = {
  site: {
    title: "We can’t find that page",
    body: "The link may be mistyped, or the page may have moved. Group buys that have ended can also disappear.",
  },
  shop: {
    title: "We can’t find that page",
    body: "The link may be wrong, or what you were looking for is no longer here - a group buy that has ended, for example.",
  },
  ops: {
    title: "Not found in Ops",
    body: "This record may have been removed, or the link is wrong. Check the address, or pick up from one of these.",
  },
};

/**
 * The 404 design, shared by the site-wide page (app/not-found.tsx), the shop
 * (app/(shop)/not-found.tsx) and the Ops console. The illustration is the
 * Ekatostore "E" - a price ladder - with its last step missing.
 */
export function NotFoundView({ variant }: { variant: NotFoundVariant }) {
  const ops = variant === "ops";
  const links = ops ? OPS_LINKS : SHOP_LINKS;
  const { title, body } = COPY[variant];
  const primary = ops ? { href: "/ops", label: "Go to the dashboard" } : { href: "/live", label: "Browse live group buys" };

  return (
    <section aria-labelledby="not-found-title" className="mx-auto flex w-full max-w-4xl flex-col gap-10 py-6 lg:py-12">
      <div className="grid items-center gap-8 text-center lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:gap-12 lg:text-left">
        <MissingStep className="mx-auto w-40 sm:w-48 lg:w-full" />
        <div className="flex flex-col items-center gap-4 lg:items-start">
          <span className="rounded-full bg-callout-warn px-3 py-1 font-mono font-semibold text-caption text-callout-warn-fg tracking-wide">
            Error 404
          </span>
          <h1 id="not-found-title" className="text-balance font-bold text-[1.75rem] text-ink leading-tight sm:text-[2.25rem]">
            {title}
          </h1>
          <p className="max-w-xl text-pretty text-body-lg text-secondary-text">{body}</p>

          {ops ? null : (
            <form action="/search" method="get" role="search" className="mt-1 flex w-full max-w-md items-center gap-2 rounded-btn border border-border-card bg-surface p-1.5 focus-within:border-accent">
              <Search className="ml-2 size-4 shrink-0 text-muted" aria-hidden />
              <label htmlFor="not-found-search" className="sr-only">Search group buys</label>
              <input
                id="not-found-search"
                name="q"
                type="search"
                placeholder="Search for a product…"
                className="h-9 min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted"
              />
              <button type="submit" className="h-9 shrink-0 rounded-btn bg-primary px-4 font-semibold text-body text-primary-foreground hover:opacity-90">
                Search
              </button>
            </form>
          )}

          <div className="mt-1 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
            <Link href={primary.href} className="inline-flex h-11 items-center justify-center rounded-btn bg-primary px-5 font-semibold text-body text-primary-foreground transition-opacity hover:opacity-90">
              {primary.label}
            </Link>
            <BackButton fallback={ops ? "/ops" : "/"} className="h-11 px-5 text-body" />
          </div>
        </div>
      </div>

      <nav aria-label="Popular pages" className="flex flex-col gap-3">
        <h2 className="text-center font-semibold text-body text-secondary-text lg:text-left">
          {ops ? "Jump to" : "Or try one of these"}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="group flex h-full items-center gap-3.5 rounded-card border border-border-card bg-surface p-4 transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-md"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/10 text-accent">{l.icon}</span>
                <span className="min-w-0">
                  <span className="block font-semibold text-body text-ink group-hover:text-accent">{l.label}</span>
                  <span className="block truncate text-caption text-muted">{l.hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}

/** The "E" price ladder with its last step missing (dashed) - and the step lying beside it. */
function MissingStep({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 180" className={cn("text-ink", className)} role="img" aria-label="The Ekatostore E with its last step missing">
      <rect x="20" y="16" width="30" height="148" rx="8" fill="currentColor" />
      <rect x="20" y="16" width="148" height="30" rx="8" fill="currentColor" />
      <rect x="20" y="75" width="115" height="30" rx="8" fill="currentColor" />
      <rect x="54" y="135" width="52" height="29" rx="8" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="3" strokeDasharray="7 6" />
      <g transform="rotate(-14 160 150)">
        <rect x="128" y="138" width="62" height="24" rx="7" className="fill-accent" />
      </g>
      <circle cx="176" cy="114" r="3.5" className="fill-accent" opacity="0.5" />
      <circle cx="190" cy="128" r="2.5" className="fill-accent" opacity="0.35" />
    </svg>
  );
}
