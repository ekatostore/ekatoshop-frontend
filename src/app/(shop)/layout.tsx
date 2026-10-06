import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";

import { fetchOrderCounts } from "@/features/account/server";
import { getLiveCount } from "@/features/auth/public-info";
import { BackToTop } from "@/components/ui/back-to-top";
import { ShopBottomNav } from "@/features/shop/components/shop-bottom-nav";
import { ShopHeader } from "@/features/shop/components/shop-header";
import { getCustomerMe } from "@/features/shop/customer-session";
import { fetchUnreadCount } from "@/features/shop/server";
import { LITE_COOKIE, liteFromRequest } from "@/lib/lite/lite";
import { LiteProvider } from "@/lib/lite/lite-provider";
import { OfflineBanner } from "@/lib/offline/offline-banner";
import { SessionSync } from "@/lib/offline/session-sync";

/**
 * Customer shell - wraps both public browsing and the signed-in areas. `me` is
 * optional (null while browsing anonymously) and only drives whether the header
 * shows the account menu or a Sign-in button.
 */
export default async function ShopLayout({ children }: { children: ReactNode }) {
  const [me, unread, liveCount] = await Promise.all([getCustomerMe(), fetchUnreadCount(), getLiveCount().catch(() => null)]);
  // Lite mode (data saver): decided by the <head> script; the cookie lets the server match it.
  const [jar, hdrs] = await Promise.all([cookies(), headers()]);
  const lite = liteFromRequest(jar.get(LITE_COOKIE)?.value, hdrs.get("save-data"));
  // The tab bar's Orders count - only for signed-in buyers.
  const openOrders = me ? ((await fetchOrderCounts())?.open ?? 0) : 0;

  return (
    <LiteProvider initial={lite}>
    <OfflineBanner />
    <SessionSync userId={me?.id ?? null} />
    <div className="flex min-h-dvh flex-col bg-background-modal">
      <ShopHeader me={me} unread={unread} />
      <main className="mx-auto w-full max-w-desktop-frame flex-1 px-4 py-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:px-6 lg:py-8 lg:pb-8">
        {children}
      </main>
      <BackToTop />
      <ShopBottomNav me={me} openOrders={openOrders} live={(liveCount ?? 0) > 0} />
    </div>
    </LiteProvider>
  );
}
