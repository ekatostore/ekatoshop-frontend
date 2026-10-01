import { redirect } from "next/navigation";

import { ProfileForm } from "@/features/account/components/profile-form";
import { getPublicConfig } from "@/features/auth/public-info";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { getCustomerMe } from "@/features/shop/customer-session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const [me, config] = await Promise.all([getCustomerMe(), getPublicConfig()]);
  if (!me) redirect("/login?next=%2Faccount%2Fprofile");
  return (
    <>
      <MobileBar title="Profile" backHref="/account" />
      <ProfileForm me={me} languages={config.languages} />
    </>
  );
}
