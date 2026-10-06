import { Mail, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";

import { ThemeToggle } from "@/components/ui/theme-toggle";
import type { PublicConfig } from "@/features/auth/public-info";
import { Wordmark } from "@/features/home/components/logo";
import type { CustomerMe } from "@/features/shop/customer-session";
import type { ShopCategory } from "@/features/shop/types";

import { Container } from "./section";

const national = (e164: string) => {
  const d = e164.replace(/\D/g, "");
  const local = d.startsWith("233") ? `0${d.slice(3)}` : d;
  return local.replace(/^(\d{3})(\d{3})(\d{3,4})$/, "$1 $2 $3");
};

/** Site footer: what we are, where to go next, how to reach a person. */
export function SiteFooter({
  config,
  me,
  categories = [],
}: {
  config: PublicConfig | null;
  me: CustomerMe | null;
  /** Top-level categories get a column of links to their pages (crawlable, unlike the browse filters). */
  categories?: Array<Pick<ShopCategory, "name" | "slug" | "parent" | "sort_order">>;
}) {
  const support = config?.support;
  const topCategories = categories
    .filter((c) => !c.parent && c.slug)
    .sort((a, b) => a.sort_order - b.sort_order)
    .slice(0, 6);
  const columns = [
    {
      title: "Shop",
      links: [
        { label: "Live group buys", href: "/live" },
        { label: "Categories", href: "/browse" },
        { label: "Search", href: "/search" },
        { label: "Request a product", href: "/requests/new" },
      ],
    },
    ...(topCategories.length
      ? [
          {
            title: "Categories",
            links: [
              ...topCategories.map((c) => ({ label: c.name, href: `/categories/${c.slug}` })),
              { label: "All categories", href: "/browse" },
            ],
          },
        ]
      : []),
    {
      title: "Help",
      links: [
        { label: "How it works", href: "/how-it-works" },
        { label: "Get the app", href: "/install" },
        { label: "Questions", href: "/#questions" },
        { label: "Help and support", href: "/support" },
        { label: "Refund policy", href: "/refund-policy" },
        { label: "Group-buy terms", href: "/terms" },
        { label: "Privacy policy", href: "/privacy" },
      ],
    },
    {
      title: "Your account",
      links: me
        ? [
            { label: "Account", href: "/account" },
            { label: "Orders", href: "/orders" },
            { label: "Saved", href: "/saved" },
            { label: "My requests", href: "/requests" },
          ]
        : [
            { label: "Create account", href: "/signup" },
            { label: "Sign in", href: "/login" },
            { label: "Track an order", href: "/orders" },
          ],
    },
  ];

  return (
    <footer className="border-lp-border border-t bg-lp-surface/60 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      {/* Brand + contacts | links. The links grid sizes itself from however many
          columns there are (Categories only appears with live group buys), so on
          tablet and desktop they always share one row. */}
      <Container className="grid gap-10 py-12 sm:py-14 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,2.6fr)] lg:gap-12 lg:py-16 xl:grid-cols-[minmax(0,1fr)_minmax(0,2.3fr)] xl:gap-16">
        <div className="max-w-[380px]">
          <Link href="/" aria-label="Ekatostore home" className="inline-block rounded-md text-[16px] text-lp-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill">
            <Wordmark />
          </Link>
          <p className="mt-4 text-[15px] text-lp-muted leading-[24px]">Group buying for Ghana. Join with others, pay import prices, and get it delivered with duty already paid.</p>
          {support && (support.whatsapp || support.phone || support.email) ? (
            <ul className="mt-6 flex flex-col gap-2.5 text-[15px]">
              {support.whatsapp ? (
                <li>
                  <a href={`https://wa.me/${support.whatsapp.replace(/\D/g, "")}`} className="inline-flex items-center gap-2.5 text-lp-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill">
                    <MessageCircle className="size-4 text-lp-muted" aria-hidden /> WhatsApp {national(support.whatsapp)}
                  </a>
                </li>
              ) : null}
              {support.phone ? (
                <li>
                  <a href={`tel:+${support.phone.replace(/\D/g, "")}`} className="inline-flex items-center gap-2.5 text-lp-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill">
                    <Phone className="size-4 text-lp-muted" aria-hidden /> {national(support.phone)}
                  </a>
                </li>
              ) : null}
              {support.email ? (
                <li>
                  <a href={`mailto:${support.email}`} className="inline-flex items-center gap-2.5 text-lp-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill">
                    <Mail className="size-4 text-lp-muted" aria-hidden /> {support.email}
                  </a>
                </li>
              ) : null}
            </ul>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 border-lp-border border-t pt-10 md:auto-cols-fr md:grid-flow-col md:gap-x-8 lg:gap-x-6 lg:border-t-0 lg:pt-0 xl:gap-x-8">
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title} className="min-w-0">
            <h2 className="font-semibold text-[13px] text-lp-ink uppercase tracking-[0.08em]">{col.title}</h2>
            <ul className="mt-4 flex flex-col gap-3">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="inline-block py-0.5 text-[15px] text-lp-muted transition-colors hover:text-lp-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        </div>
      </Container>
      <Container className="flex flex-col gap-4 border-lp-border border-t py-6 text-[13px] text-lp-faint sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-5">
          <p>© {new Date().getFullYear()} Ekatostore. Payments are processed by Paystack.</p>
          <nav aria-label="Legal" className="flex gap-4">
            <Link href="/terms" className="hover:text-lp-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill">Terms</Link>
            <Link href="/privacy" className="hover:text-lp-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill">Privacy</Link>
          </nav>
        </div>
        <ThemeToggle />
      </Container>
    </footer>
  );
}
