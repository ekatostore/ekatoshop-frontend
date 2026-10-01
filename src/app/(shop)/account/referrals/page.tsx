import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/ui";
import { ReferralView } from "@/features/account/components/referral-view";
import { fetchReferrals } from "@/features/account/queries";
import { hasSession } from "@/lib/auth/session";

export const metadata = { title: "Refer & earn" };
export const dynamic = "force-dynamic";

export default async function ReferralsPage() {
  if (!(await hasSession("customer"))) redirect("/login?next=%2Faccount%2Freferrals");
  const referrals = await fetchReferrals();

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <Link href="/account" className="inline-flex items-center gap-1 text-caption text-secondary-text hover:text-ink">
          <ChevronLeft className="size-3.5" /> Account
        </Link>
        <PageHeader title="Refer &amp; earn" />
      </div>
      <ReferralView
        code={referrals.referral_code}
        creditEarned={referrals.credit_earned}
        referralCount={referrals.referrals.length}
      />
    </div>
  );
}
