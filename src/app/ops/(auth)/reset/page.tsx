import Link from "next/link";

import { Callout } from "@/components/ui";
import { OpsAuthShell } from "@/features/auth/components/ops-auth-shell";
import { StaffResetConfirmForm } from "@/features/auth/components/staff-reset-confirm-form";
import { firstParam } from "@/features/auth/redirect";

export const metadata = { title: "Set a new password" };

export default async function OpsResetPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const token = firstParam((await searchParams).token);

  if (!token) {
    return (
      <OpsAuthShell
        title="Reset link needed"
        footer={
          <Link href="/ops/forgot-password" className="font-medium text-accent hover:underline">
            Request a new link
          </Link>
        }
      >
        <Callout tone="error" title="This link is incomplete">
          Open the reset link from your email, or request a new one.
        </Callout>
      </OpsAuthShell>
    );
  }

  return (
    <OpsAuthShell title="Set a new password">
      <StaffResetConfirmForm token={token} />
    </OpsAuthShell>
  );
}
