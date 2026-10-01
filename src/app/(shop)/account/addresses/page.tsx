import { AddressesCard } from "@/features/account/components/account-cards";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { fetchAddresses } from "@/features/shop/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Delivery addresses" };

export default async function AddressesPage() {
  const addresses = await fetchAddresses();
  return (
    <>
      <MobileBar title="Delivery addresses" backHref="/account" />
      <AddressesCard addresses={addresses} variant="page" title="Delivery addresses" />
    </>
  );
}
