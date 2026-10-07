import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/ui";
import { SecurityPanel } from "@/features/account/components/security-panel";
import { getSecurity } from "@/features/account/session-actions";
import { hasSession } from "@/lib/auth/session";

export const metadata = { title: "Security" };
export const dynamic = "force-dynamic";

/** Devices signed in, sign-out controls and recent account changes. */
export default async function SecurityPage() {
  if (!(await hasSession("customer"))) redirect("/login?next=%2Faccount%2Fsecurity");
  const { sessions, activity } = await getSecurity();
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <Link href="/account" className="inline-flex items-center gap-1 text-caption text-secondary-text hover:text-ink">
        <ChevronLeft className="size-3.5" /> Account
      </Link>
      <PageHeader title="Security" />
      <SecurityPanel sessions={sessions} activity={activity} />
    </div>
  );
}
