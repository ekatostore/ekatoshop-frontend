import Link from "next/link";

import { Callout, Pill } from "@/components/ui";
import { InviteAcceptForm } from "@/features/auth/components/invite-accept-form";
import { OpsAuthShell } from "@/features/auth/components/ops-auth-shell";
import { getInvitePreview } from "@/features/auth/staff-session";
import { formatDate } from "@/lib/format/date";

export const metadata = { title: "Accept your invite" };

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const invite = await getInvitePreview(token);

  // 404 → invalid or expired token.
  if (!invite) {
    return (
      <OpsAuthShell
        title="Invite not found"
        footer={
          <Link href="/ops/login" className="font-medium text-accent hover:underline">
            Go to sign in
          </Link>
        }
      >
        <Callout tone="error" title="This invite link is invalid or has expired">
          Ask whoever invited you to send a fresh one.
        </Callout>
      </OpsAuthShell>
    );
  }

  // Valid token, but already used or otherwise not open.
  if (invite.status !== "pending") {
    return (
      <OpsAuthShell
        title="Invite already used"
        footer={
          <Link href="/ops/login" className="font-medium text-accent hover:underline">
            Go to sign in
          </Link>
        }
      >
        <Callout tone="info" title="Nothing to do here">
          This invite has already been accepted. Sign in with your email and password instead.
        </Callout>
      </OpsAuthShell>
    );
  }

  return (
    <OpsAuthShell
      title="Join the team"
      subtitle={
        <>
          You were invited
          {invite.invited_by ? ` by ${invite.invited_by.full_name}` : ""} to join Ekatostore Ops.
        </>
      }
    >
      <div className="mb-5 flex flex-col gap-2 rounded-box bg-background-modal p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-caption text-secondary-text">Email</span>
          <span className="font-medium text-body text-ink">{invite.email}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-caption text-secondary-text">Role</span>
          <Pill tone="neutral">{invite.role.name}</Pill>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-caption text-secondary-text">Invite expires</span>
          <span className="text-body text-ink">{formatDate(invite.expires_at)}</span>
        </div>
      </div>

      <InviteAcceptForm token={token} />
    </OpsAuthShell>
  );
}
