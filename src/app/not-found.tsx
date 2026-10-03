import { PathAwareNotFound } from "@/components/not-found/path-aware-not-found";
import { getPublicConfig } from "@/features/auth/public-info";
import { SiteFooter } from "@/features/landing/components/site-footer";
import { SiteHeader } from "@/features/landing/components/site-header";
import { getCustomerMe } from "@/features/shop/customer-session";
import { fetchUnreadCount } from "@/features/shop/server";

export const metadata = { title: "Page not found", robots: { index: false, follow: true } };

/**
 * Any address that doesn't exist: the landing page's own header and footer
 * around the 404 design, so it feels like part of the site. Each piece of data
 * falls back quietly - a 404 page must never fail itself. Staff addresses
 * (/ops/...) get Ops links.
 */
export default async function NotFound() {
  const [me, unread, config] = await Promise.all([
    getCustomerMe().catch(() => null),
    fetchUnreadCount().catch(() => 0),
    getPublicConfig().catch(() => null),
  ]);
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-lp-bg text-lp-ink">
      <SiteHeader me={me} unread={unread} />
      <main className="flex-1 px-4 pt-6 pb-14 sm:px-6 lg:pt-10 lg:pb-20">
        <PathAwareNotFound />
      </main>
      <SiteFooter config={config} me={me} />
    </div>
  );
}
