import type { ReactNode } from "react";

import { BackToTop } from "@/components/ui/back-to-top";
import { ShopBottomNav } from "@/features/shop/components/shop-bottom-nav";
import { ShopHeader } from "@/features/shop/components/shop-header";
import { getCustomerMe } from "@/features/shop/customer-session";
import { fetchUnreadCount } from "@/features/shop/server";

/**
 * Customer shell - wraps both public browsing and the signed-in areas. `me` is
 * optional (null while browsing anonymously) and only drives whether the header
 * shows the account menu or a Sign-in button.
 */
export default async function ShopLayout({ children }: { children: ReactNode }) {
  const [me, unread] = await Promise.all([getCustomerMe(), fetchUnreadCount()]);

  return (
    <div className="flex min-h-dvh flex-col bg-background-modal">
      <ShopHeader me={me} unread={unread} />
      <main className="mx-auto w-full max-w-desktop-frame flex-1 px-4 py-5 pb-24 lg:px-6 lg:py-8 lg:pb-8">
        {children}
      </main>
      <BackToTop />
      <ShopBottomNav />
    </div>
  );
}
