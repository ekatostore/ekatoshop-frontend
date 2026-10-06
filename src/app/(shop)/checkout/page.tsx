import { notFound, redirect } from "next/navigation";

import { env } from "@/env";
import { getPublicConfig } from "@/features/auth/public-info";
import { quoteCheckout } from "@/features/checkout/actions";
import { CheckoutView } from "@/features/checkout/components/checkout-view";
import { isOpen, maxQuantity } from "@/features/shop/campaign-math";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { getCustomerMe } from "@/features/shop/customer-session";
import { fetchCampaign } from "@/features/shop/queries";
import { fetchAddresses, fetchSavedCards, fetchSavedWallets } from "@/features/shop/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Checkout (designs: desktop + mobile). The tier is the campaign's current band - never chosen here. */
export default async function CheckoutPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const campaignId = first(sp.campaign);
  if (!campaignId) redirect("/");
  const qtyRaw = Number.parseInt(first(sp.qty) ?? "1", 10);

  const [campaign, me] = await Promise.all([fetchCampaign(campaignId), getCustomerMe()]);
  if (!campaign) notFound();
  if (!me) redirect(`/login?next=${encodeURIComponent(`/checkout?campaign=${campaignId}&qty=${Number.isFinite(qtyRaw) ? qtyRaw : 1}`)}`);
  if (!isOpen(campaign, new Date())) redirect(`/campaigns/${campaign.id}`);

  const qty = Math.min(Math.max(1, Number.isFinite(qtyRaw) ? qtyRaw : 1), maxQuantity(campaign));
  const [addresses, savedCards, savedWallets, config] = await Promise.all([fetchAddresses(), fetchSavedCards(), fetchSavedWallets(), getPublicConfig()]);
  const address = addresses.find((a) => a.is_default) ?? addresses[0] ?? null;
  // The server's price for this destination (S3); the view re-quotes when the destination changes.
  const quote = await quoteCheckout({ campaign_id: campaign.id, quantity: qty, destination: address ? { address_id: address.id } : { region: "Greater Accra" }, use_wallet: Number(me.wallet_balance ?? 0) > 0 });

  return (
    <>
      <MobileBar title="Checkout" backHref={`/campaigns/${campaign.id}`} />
      <CheckoutView
        campaign={campaign}
        qty={qty}
        me={{ full_name: me.full_name, phone: me.phone }}
        address={address ? { id: address.id, line1: [address.line1, address.line2, address.area].filter(Boolean).join(", "), city: address.city, region: address.region || "Greater Accra" } : null}
        savedCards={savedCards}
        savedWallets={savedWallets}
        refundSlaDays={config.refundSlaDays}
        serverNow={new Date().toISOString()}
        initialQuote={quote.ok ? quote.data : null}
        transferEnabled={env.NEXT_PUBLIC_PAY_WITH_TRANSFER === "on"}
        walletBalance={Number(me.wallet_balance ?? 0) || 0}
        // Quick join (from the campaign page): press Pay once, only with a saved address,
        // a default saved MoMo wallet and a fresh quote - else this is a normal checkout.
        autoPay={first(sp.quick) === "1" && Boolean(address) && savedWallets.some((w) => w.is_default) && quote.ok}
      />
    </>
  );
}
