import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AccountNav } from "@/features/account/components/account-cards";
import { NOINDEX } from "@/lib/seo";

/** A buyer's account - kept out of search results. */
export const metadata: Metadata = { robots: NOINDEX };

/** Account area: side navigation on desktop; phones navigate from the account hub. */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="lg:grid lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-7">
      <aside className="hidden lg:block">
        <AccountNav />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
