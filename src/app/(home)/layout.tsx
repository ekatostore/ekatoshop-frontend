import type { ReactNode } from "react";

import { fetchOrderCounts } from "@/features/account/server";
import { getLiveCount } from "@/features/auth/public-info";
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
  const [me, unread, liveCount] = await Promise.all([getCustomerMe(), fetchUnreadCount(), getLiveCount().catch(() => null)]);
  // The tab bar's Orders count - only for signed-in buyers.
  const openOrders = me ? ((await fetchOrderCounts())?.open ?? 0) : 0;
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-lp-bg text-lp-ink">
      <SiteHeader me={me} unread={unread} />
      <main className="flex-1">{children}</main>
      <BackToTop />
      <ShopBottomNav me={me} openOrders={openOrders} live={(liveCount ?? 0) > 0} />
    </div>
  );
}
