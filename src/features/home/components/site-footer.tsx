import Link from "next/link";

import { ThemeToggle } from "@/components/ui";
import { COMPANY } from "@/features/fulfilment/company";

import { Label } from "./ui";

const COLUMNS = [
  { title: "Shop", links: [["Live group buys", "/live"], ["Categories", "/browse"], ["Search", "/search"], ["Request a product", "/requests/new"]] },
  { title: "Help", links: [["How it works", "/how-it-works"], ["Refund policy", "/refund-policy"], ["Help & support", "/support"]] },
  { title: "Account", links: [["Sign in", "/login"], ["Create an account", "/signup"], ["My orders", "/orders"]] },
] as const;

/** Dense footer: where to go next, who we are, and the light / dark / system switch. */
export function SiteFooter() {
  return (
    <footer className="border-home-border border-t bg-home-surface px-5 pt-14 pb-28 lg:px-6 lg:pb-10">
      <div className="mx-auto max-w-desktop-frame">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Link href="/" className="font-semibold text-[15px] text-home-fg tracking-[-0.02em]">
              Ekatostore
            </Link>
            <p className="mt-3 max-w-xs text-home-muted text-mkt-small">Group buying for Ghana. One bulk order from the factory, shared by everyone who joins.</p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            {COLUMNS.map((c) => (
              <div key={c.title}>
                <Label>{c.title}</Label>
                <ul className="mt-4 space-y-2.5">
                  {c.links.map(([label, href]) => (
                    <li key={href}>
                      <Link href={href} className="text-home-muted text-mkt-small transition-colors hover:text-home-fg">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-14 flex flex-col gap-4 border-home-border border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-home-subtle text-mkt-meta">
            © {new Date().getFullYear()} {COMPANY.name}{COMPANY.address ? ` · ${COMPANY.address}` : ""}
          </p>
          <div className="flex items-center gap-3">
            <span className="font-mono text-home-subtle text-mkt-meta">theme</span>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </footer>
  );
}
