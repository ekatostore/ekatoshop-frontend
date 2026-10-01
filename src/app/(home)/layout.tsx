import type { ReactNode } from "react";

import { SiteHeader } from "@/features/landing/components/site-header";
import { BackToTop } from "@/components/ui/back-to-top";
import { ShopBottomNav } from "@/features/shop/components/shop-bottom-nav";
import { getCustomerMe } from "@/features/shop/customer-session";
import { fetchUnreadCount } from "@/features/shop/server";

/**
 * Landing frame: its own header (glass once scrolled), the shop's tab bar on phones, and a
 * full-bleed <main> (the shop layout's padded, max-width <main> would box in the bands).
 */
export default async function HomeLayout({ children }: { children: ReactNode }) {
  const [me, unread] = await Promise.all([getCustomerMe(), fetchUnreadCount()]);
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-lp-bg text-lp-ink">
      <SiteHeader me={me} unread={unread} />
      <main className="flex-1">{children}</main>
      <BackToTop />
      <ShopBottomNav />
    </div>
  );
}
