import { notFound } from "next/navigation";

import { Card, CardBody } from "@/components/ui";
import { AddressForm } from "@/features/account/components/address-form";
import { nationalPhone } from "@/features/shop/campaign-math";
import { fetchRegions } from "@/features/account/server";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { fetchAddresses, type ShopAddress } from "@/features/shop/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit address" };

export default async function EditAddressPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [list, regions] = await Promise.all([fetchAddresses(), fetchRegions()]);
  const a = list.find((x) => x.id === id) as (ShopAddress & { recipient_name?: string | null; notes?: string | null }) | undefined;
  if (!a) notFound();
  return (
    <div className="mx-auto w-full max-w-2xl">
      <MobileBar title="Edit address" backHref="/account/addresses" />
      <h1 className="mb-4 hidden font-bold text-heading text-ink lg:block">Edit address</h1>
      <Card className="eka-rise">
        <CardBody className="lg:p-5">
          <AddressForm
            regions={regions}
            id={a.id}
            initial={{ label: a.label || undefined, recipient_name: a.recipient_name ?? "", contact_phone: a.contact_phone ? nationalPhone(a.contact_phone) : "", region: a.region || "Greater Accra", city: a.city, line1: [a.line1, a.line2].filter(Boolean).join(", "), area: a.area, notes: a.notes ?? "", is_default: a.is_default }}
          />
        </CardBody>
      </Card>
    </div>
  );
}
