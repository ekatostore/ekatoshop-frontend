import { ArrowUpRight, Boxes, HelpCircle, LayoutDashboard, LayoutGrid, LifeBuoy, Megaphone, Package, Radio, Search, ShoppingBag } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { EkatoMark, HARBOUR, MARIGOLD } from "@/components/brand/ekato-mark";
import { cn } from "@/lib/cn";

import { BackButton } from "./back-button";

export type NotFoundVariant = "site" | "shop" | "ops";

type QuickLink = { href: string; label: string; hint: string; icon: ReactNode };

const I = "size-[18px]";
const SHOP_LINKS: QuickLink[] = [
  { href: "/live", label: "Live group buys", hint: "Join before they close", icon: <Radio className={I} aria-hidden /> },
  { href: "/browse", label: "Browse by category", hint: "Phones, laptops, appliances", icon: <LayoutGrid className={I} aria-hidden /> },
  { href: "/how-it-works", label: "How it works", hint: "Import prices, duty included", icon: <HelpCircle className={I} aria-hidden /> },
  { href: "/orders", label: "My orders", hint: "Track what you’ve joined", icon: <Package className={I} aria-hidden /> },
  { href: "/support", label: "Help & support", hint: "Chat with our team", icon: <LifeBuoy className={I} aria-hidden /> },
];
const OPS_LINKS: QuickLink[] = [
  { href: "/ops", label: "Dashboard", hint: "Today at a glance", icon: <LayoutDashboard className={I} aria-hidden /> },
  { href: "/ops/campaigns", label: "Campaigns", hint: "Group buys and drafts", icon: <Megaphone className={I} aria-hidden /> },
  { href: "/ops/orders", label: "Orders", hint: "Buyers and payments", icon: <ShoppingBag className={I} aria-hidden /> },
  { href: "/ops/catalog", label: "Catalog", hint: "Products and suppliers", icon: <Boxes className={I} aria-hidden /> },
  { href: "/ops/support", label: "Support", hint: "Buyer conversations", icon: <LifeBuoy className={I} aria-hidden /> },
];

const COPY: Record<NotFoundVariant, { title: string; body: string }> = {
  site: {
    title: "Looks like this page sold out.",
    body: "The link may be mistyped, or the page has moved. Group buys that have ended disappear too - but there’s plenty still live.",
  },
  shop: {
    title: "Looks like this page sold out.",
    body: "What you were looking for isn’t here any more - a group buy that has ended, or a link that’s changed. Let’s find you something else.",
  },
  ops: {
    title: "Not found in Ops.",
    body: "This record may have been removed, or the link is wrong. Check the address, or pick up from one of these.",
  },
};

/**
 * The 404 design (site-wide, shop and Ops): a harbour-navy panel with the
 * Ekatostore app icon missing its last step - the step itself falling away -
 * then quick links. The panel stays navy in both themes (a brand moment).
 */
export function NotFoundView({ variant }: { variant: NotFoundVariant }) {
  const ops = variant === "ops";
  const links = ops ? OPS_LINKS : SHOP_LINKS;
  const { title, body } = COPY[variant];
  const primary = ops ? { href: "/ops", label: "Go to the dashboard" } : { href: "/live", label: "Browse live group buys" };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 lg:gap-10">
      <section
        aria-labelledby="not-found-title"
        className="relative isolate overflow-hidden rounded-[1.75rem] px-6 py-10 text-white shadow-[0_24px_60px_-28px_rgb(15_28_51/0.55)] sm:px-10 sm:py-12 lg:px-14 lg:py-16"
        style={{ backgroundColor: HARBOUR }}
      >
        {/* Backdrop: dotted grid, marigold glow, a cooler glow opposite. */}
        <div aria-hidden className="absolute inset-0 -z-10 opacity-[0.14] [background-image:radial-gradient(rgb(255_255_255)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_75%)]" />
        <div aria-hidden className="absolute -top-24 -right-16 -z-10 size-72 rounded-full blur-3xl" style={{ backgroundColor: MARIGOLD, opacity: 0.22 }} />
        <div aria-hidden className="absolute -bottom-28 -left-20 -z-10 size-72 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-14">
          <div className="order-2 flex flex-col items-center gap-5 text-center lg:order-1 lg:items-start lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 font-mono font-semibold text-[0.75rem] uppercase tracking-[0.14em] ring-1 ring-white/15" style={{ color: MARIGOLD }}>
              <span className="size-1.5 rounded-full" style={{ backgroundColor: MARIGOLD }} />
              Error 404
            </span>
            <h1 id="not-found-title" className="text-balance font-bold text-[2rem] leading-[1.1] tracking-[-0.02em] sm:text-[2.6rem] lg:text-[3rem]">
              {title}
            </h1>
            <p className="max-w-xl text-pretty text-[1.0625rem] text-white/75 leading-relaxed">{body}</p>

            {ops ? null : (
              <form action="/search" method="get" role="search" className="mt-1 flex w-full max-w-md items-center gap-2 rounded-2xl bg-white/10 p-1.5 ring-1 ring-white/15 backdrop-blur focus-within:ring-white/40">
                <Search className="ml-2.5 size-4 shrink-0 text-white/60" aria-hidden />
                <label htmlFor="not-found-search" className="sr-only">Search group buys</label>
                <input
                  id="not-found-search"
                  name="q"
                  type="search"
                  placeholder="Search phones, laptops, appliances…"
                  className="h-10 min-w-0 flex-1 bg-transparent text-[0.9375rem] text-white outline-none placeholder:text-white/45"
                />
                <button type="submit" className="h-10 shrink-0 rounded-xl bg-white px-4 font-semibold text-[0.9375rem] transition-opacity hover:opacity-90" style={{ color: HARBOUR }}>
                  Search
                </button>
              </form>
            )}

            <div className="mt-1 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Link
                href={primary.href}
                className="inline-flex h-12 items-center justify-center rounded-xl px-6 font-semibold text-[0.9375rem] shadow-[0_8px_24px_-8px_rgb(242_178_51/0.6)] transition-transform hover:-translate-y-0.5"
                style={{ backgroundColor: MARIGOLD, color: HARBOUR }}
              >
                {primary.label}
              </Link>
              <BackButton fallback={ops ? "/ops" : "/"} className="h-12 rounded-xl border-white/25 bg-transparent px-6 text-[0.9375rem] text-white hover:bg-white/10" />
            </div>
          </div>

          <FallenStep className="order-1 mx-auto w-52 sm:w-60 lg:order-2 lg:w-full lg:max-w-[22rem]" />
        </div>
      </section>

      <nav aria-label="Popular pages" className="flex flex-col gap-4">
        <h2 className="text-center font-semibold text-[0.8125rem] text-muted uppercase tracking-[0.12em] lg:text-left">
          {ops ? "Jump to" : "Where to next"}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="group flex h-full items-center gap-3.5 rounded-2xl border border-border-card bg-surface p-4 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-ink/15 hover:shadow-[0_12px_28px_-14px_rgb(15_28_51/0.35)]"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: HARBOUR, color: MARIGOLD }}>{l.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-[0.9375rem] text-ink">{l.label}</span>
                  <span className="block truncate text-caption text-muted">{l.hint}</span>
                </span>
                <ArrowUpRight className="size-4 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/** The app icon (navy tile, marigold E) missing its last step, which falls away beside it; "404" behind. */
function FallenStep({ className }: { className?: string }) {
  return (
    <div className={cn("relative aspect-square", className)} role="img" aria-label="The Ekatostore logo with its last step falling away">
      <span aria-hidden className="absolute inset-0 grid select-none place-items-center font-bold font-mono text-[7.5rem] text-white/[0.06] leading-none tracking-[-0.06em] sm:text-[8.5rem]">
        404
      </span>
      <div
        className="absolute inset-[14%] grid -rotate-6 place-items-center rounded-[22%] shadow-[0_30px_60px_-20px_rgb(0_0_0/0.6)] ring-1 ring-white/12"
        style={{ background: "linear-gradient(145deg, #1a2d52 0%, #0f1c33 70%)" }}
      >
        <EkatoMark missingLastStep className="w-[58%]" />
      </div>
      {/* The missing step, falling away. */}
      <span
        aria-hidden
        className="absolute right-[2%] bottom-[6%] h-[11%] w-[30%] rotate-[24deg] rounded-[0.6rem] shadow-[0_10px_24px_-8px_rgb(242_178_51/0.7)]"
        style={{ backgroundColor: MARIGOLD }}
      />
      <span aria-hidden className="absolute right-[24%] bottom-[22%] size-2 rounded-full opacity-70" style={{ backgroundColor: MARIGOLD }} />
      <span aria-hidden className="absolute right-[15%] bottom-[29%] size-1.5 rounded-full opacity-45" style={{ backgroundColor: MARIGOLD }} />
    </div>
  );
}
