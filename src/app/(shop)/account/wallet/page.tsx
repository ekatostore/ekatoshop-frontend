import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/ui";
import { WalletView } from "@/features/account/components/wallet-view";
import { fetchWallet } from "@/features/account/queries";
import { hasSession } from "@/lib/auth/session";

export const metadata = { title: "Wallet" };
export const dynamic = "force-dynamic";

export default async function WalletPage() {
  if (!(await hasSession("customer"))) redirect("/login?next=%2Faccount%2Fwallet");
  const wallet = await fetchWallet();

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <Link href="/account" className="inline-flex items-center gap-1 text-caption text-secondary-text hover:text-ink">
          <ChevronLeft className="size-3.5" /> Account
        </Link>
        <PageHeader title="Wallet" />
      </div>
      <WalletView wallet={wallet} />
    </div>
  );
}
