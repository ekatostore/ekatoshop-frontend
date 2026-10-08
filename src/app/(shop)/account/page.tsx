import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { LinkArrow } from "@/components/ui/link-arrow";
import { Avatar } from "@/components/ui";
import { AddressesCard, NotifPrefsCard, PaymentMethodsCard, SignOutButton } from "@/features/account/components/account-cards";
import { ProfileForm } from "@/features/account/components/profile-form";
import { Panel } from "@/features/account/components/ui";
import { fetchAccountSummary, fetchAllOrders, fetchNotifPrefs, fetchPaymentMethods, fetchRefunds } from "@/features/account/server";
import { getPublicConfig } from "@/features/auth/public-info";
import { groupCounts, heldTotal } from "@/features/orders/order-view";
import { nationalPhone } from "@/features/shop/campaign-math";
import { getCustomerMe } from "@/features/shop/customer-session";
import { fetchAddresses } from "@/features/shop/server";
import { rawServerJson } from "@/lib/api/raw-server";
import { cn } from "@/lib/cn";
import { InstallApp } from "@/components/pwa/install-app";
import { DataSaverCard } from "@/lib/lite/data-saver-card";
import { PayoutNumberCard } from "@/features/account/components/payout-number-card";
import { getPayoutState } from "@/features/account/payout-actions";
import { YourDataCard } from "@/features/account/components/your-data-card";
import { SecurityCard } from "@/features/account/components/security-card";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account" };

const ghs = (v: number) => `₵ ${Math.round(v).toLocaleString("en-GH")}`;

/** Account (designs: desktop profile page + mobile hub). */
export default async function AccountPage() {
  const me = await getCustomerMe();
  if (!me) redirect("/login?next=%2Faccount");
  const payoutState = await getPayoutState().catch(() => null);
  const [addresses, methods, prefs, summary, orders, refunds, config, savedCount, openRequests] = await Promise.all([
    fetchAddresses(),
    fetchPaymentMethods(),
    fetchNotifPrefs(),
    fetchAccountSummary(),
    fetchAllOrders().catch(() => []),
    fetchRefunds(),
    getPublicConfig(),
    rawServerJson<{ count?: number } | unknown[]>("customer", "/api/v1/shop/saved/").then((d) => (Array.isArray(d) ? d.length : (d.count ?? null))).catch(() => null),
    rawServerJson<{ results?: { status?: string }[] } | { status?: string }[]>("customer", "/api/v1/shop/product-requests/")
      .then((d) => (Array.isArray(d) ? d : (d.results ?? [])).filter((r) => r.status !== "closed").length)
      .catch(() => 0),
  ]);
  const open = summary?.open_orders ?? groupCounts(orders).open;
  const held = summary?.funds_held_ghs !== undefined ? Number(summary.funds_held_ghs) : heldTotal(orders).amount;
  const savedSoFar = summary?.saved_vs_retail_ghs !== undefined && summary.saved_vs_retail_ghs !== null ? Number(summary.saved_vs_retail_ghs) : null;
  const pendingRefunds = summary?.refunds_pending ?? refunds.filter((r) => r.status === "queued" || r.status === "processing").length;
  const credit = Number(me.wallet_balance ?? 0);

  const links = [
    { href: "/orders", label: "My orders", value: `${open} open`, tone: "" },
    { href: "/saved", label: "Saved campaigns", value: savedCount !== null ? String(summary?.saved_count ?? savedCount) : "", tone: "" },
    { href: "/requests", label: "My requests", value: openRequests ? `${openRequests} open` : "", tone: "" },
    { href: "/account/refunds", label: "Refunds", value: pendingRefunds ? `${pendingRefunds} pending` : "", tone: "text-danger" },
    { href: "/install", label: "Install the app", value: "", tone: "" },
    { href: "/account/security", label: "Security", value: "", tone: "" },
  ];

  return (
    <>
      {/* ───────── Phone hub ───────── */}
      <div className="flex flex-col gap-3 lg:hidden">
        <div className="-mx-4 -mt-5 bg-nav px-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-5 text-on-solid">
          <Link href="/account/profile" className="flex items-center gap-3.5">
            <Avatar name={me.full_name} src={me.avatar_url} size="lg" className="eka-pop size-12 bg-on-solid/15 font-bold text-body-lg text-on-solid" />
            <span className="min-w-0">
              <span className="block truncate font-bold text-heading">{me.full_name}</span>
              <span className="block font-mono text-body text-nav-fg">{nationalPhone(me.phone)}</span>
            </span>
            <ChevronRight className="ml-auto size-5 text-nav-fg" aria-label="Edit profile" />
          </Link>
          <dl className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="flex flex-col-reverse rounded-box bg-on-solid/[0.08] px-3.5 py-2.5">
              <dt className="text-caption text-nav-fg">Held now</dt>
              <dd className="font-bold font-mono text-heading">{ghs(held)}</dd>
            </div>
            {savedSoFar !== null ? (
              <div className="flex flex-col-reverse rounded-box bg-on-solid/[0.08] px-3.5 py-2.5">
                <dt className="text-caption text-nav-fg">Saved so far</dt>
                <dd className="font-bold font-mono text-heading text-signal-good">{ghs(savedSoFar)}</dd>
              </div>
            ) : (
              <div className="flex flex-col-reverse rounded-box bg-on-solid/[0.08] px-3.5 py-2.5">
                <dt className="text-caption text-nav-fg">Credit to spend</dt>
                <dd className="font-bold font-mono text-heading text-signal-good">{ghs(credit)}</dd>
              </div>
            )}
          </dl>
        </div>

        <Panel className="p-0 lg:p-0" index={0}>
          <ul>
            {links.map((l, i) => (
              <li key={l.href} className={cn(i > 0 && "border-border-hairline border-t")}>
                <Link href={l.href} className="flex items-center justify-between px-4 py-3.5 active:bg-background-modal">
                  <span className="font-semibold text-body text-ink">{l.label}</span>
                  <span className={cn("inline-flex items-center font-mono text-body text-secondary-text", l.tone && l.value ? l.tone : "")}>
                    {l.value}
                    <LinkArrow className="text-muted" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
        <AddressesCard addresses={addresses} title="Delivery addresses" />
        <PaymentMethodsCard methods={methods} fallbackMomo={me.phone} title="Payment & payout methods" compact />
        {prefs ? <NotifPrefsCard prefs={prefs} /> : null}
        {payoutState ? <PayoutNumberCard state={payoutState} /> : null}
        <DataSaverCard />
        <YourDataCard />
        <InstallApp />
        <Panel className="p-0 lg:p-0" index={4}>
          <ul className="px-4">
            {[
              { href: "/how-it-works", label: "How group buying works" },
              { href: "/refund-policy", label: "Refund policy" },
              { href: "/support", label: "Help & support" },
            ].map((l) => (
              <li key={l.href} className="border-border-hairline border-b">
                <Link href={l.href} className="block py-3.5 font-semibold text-body text-ink">{l.label}</Link>
              </li>
            ))}
            <li><SignOutButton /></li>
          </ul>
        </Panel>
      </div>

      {/* ───────── Desktop ───────── */}
      <div className="hidden flex-col gap-5 lg:flex">
        <ProfileForm me={me} languages={config.languages} />
        <div className="grid grid-cols-2 gap-5">
          <AddressesCard addresses={addresses} />
          <PaymentMethodsCard methods={methods} fallbackMomo={me.phone} />
        </div>
        <div className="grid grid-cols-2 gap-5">
          {payoutState ? <PayoutNumberCard state={payoutState} /> : <span />}
          <DataSaverCard />
          <SecurityCard />
          <YourDataCard />
          <InstallApp />
        </div>
      </div>
    </>
  );
}
