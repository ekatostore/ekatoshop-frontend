import { Card, CardBody } from "@/components/ui";
import { AddressForm } from "@/features/account/components/address-form";
import { nationalPhone } from "@/features/shop/campaign-math";
import { fetchRegions } from "@/features/account/server";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { getCustomerMe } from "@/features/shop/customer-session";
import { fetchAddresses } from "@/features/shop/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add delivery address" };

export default async function NewAddressPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [me, addresses, sp, regions] = await Promise.all([getCustomerMe(), fetchAddresses(), searchParams, fetchRegions()]);
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/account/addresses";
  return (
    <div className="mx-auto w-full max-w-2xl">
      <MobileBar title="Add delivery address" backHref="/account/addresses" />
      <header className="mb-4 hidden lg:block">
        <h1 className="font-bold text-heading text-ink">Add delivery address</h1>
        <p className="mt-1 text-body text-secondary-text">Where should we deliver? You’ll see the delivery fee before you save.</p>
      </header>
      <Card className="eka-rise">
        <CardBody className="lg:p-5">
          <AddressForm
            regions={regions}
            returnTo={next}
            initial={{ recipient_name: me?.full_name ?? "", contact_phone: me ? nationalPhone(me.phone) : "", region: "Greater Accra", city: "Accra", line1: "", area: "", notes: "", is_default: addresses.length === 0 }}
          />
        </CardBody>
      </Card>
    </div>
  );
}
