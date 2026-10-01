import { PaymentMethodsCard } from "@/features/account/components/account-cards";
import { fetchPaymentMethods } from "@/features/account/server";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { getCustomerMe } from "@/features/shop/customer-session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Payment & payouts" };

export default async function PaymentsPage() {
  const [methods, me] = await Promise.all([fetchPaymentMethods(), getCustomerMe()]);
  return (
    <>
      <MobileBar title="Payment & payouts" backHref="/account" />
      <PaymentMethodsCard methods={methods} fallbackMomo={me?.phone ?? null} />
    </>
  );
}
