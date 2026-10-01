import { Card, CardBody } from "@/components/ui";
import { AddPaymentMethod } from "@/features/account/components/add-payment-method";
import { fetchPaymentMethods } from "@/features/account/server";
import type { MomoProvider } from "@/features/shop/campaign-math";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { getCustomerMe } from "@/features/shop/customer-session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add payment method" };

export default async function AddPaymentPage() {
  const [methods, me] = await Promise.all([fetchPaymentMethods(), getCustomerMe()]);
  const saved: Partial<Record<MomoProvider, string>> = {};
  for (const m of methods) if (m.type === "momo" && m.provider && m.masked) saved[m.provider as MomoProvider] = m.masked;
  return (
    <div className="mx-auto w-full max-w-2xl">
      <MobileBar title="Add payment method" backHref="/account/payments" />
      <header className="mb-4 hidden lg:block">
        <h1 className="font-bold text-heading text-ink">Add payment method</h1>
        <p className="mt-1 text-body text-secondary-text">Save a MoMo number or card for faster checkout. We confirm it with a ₵1 check that comes straight back.</p>
      </header>
      <Card className="eka-rise">
        <CardBody className="lg:p-5">
          <AddPaymentMethod saved={saved} defaultPhone={me?.phone ?? ""} />
        </CardBody>
      </Card>
    </div>
  );
}
