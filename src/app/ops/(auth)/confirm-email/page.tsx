import Link from "next/link";

import { Callout } from "@/components/ui";
import { OpsAuthShell } from "@/features/auth/components/ops-auth-shell";
import { StaffConfirmEmailForm } from "@/features/auth/components/staff-confirm-email-form";
import { firstParam } from "@/features/auth/redirect";

export const metadata = { title: "Confirm your new email" };

/** Opened from the "Confirm your new ekatostore Ops email" message. */
export default async function OpsConfirmEmailPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const token = firstParam((await searchParams).token);
  return (
    <OpsAuthShell title="Confirm your new email" subtitle="This makes it the address you sign in with and where Ops emails go.">
      {token ? (
        <StaffConfirmEmailForm token={token} />
      ) : (
        <div className="flex flex-col gap-4">
          <Callout tone="error">This link is missing its code. Open it straight from the email, or change your email again from My account.</Callout>
          <Link href="/ops/account" className="text-center font-semibold text-accent text-body hover:underline">
            Go to My account
          </Link>
        </div>
      )}
    </OpsAuthShell>
  );
}
