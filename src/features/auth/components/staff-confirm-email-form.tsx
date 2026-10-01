"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { Button, Callout } from "@/components/ui";

import { confirmStaffEmail } from "../staff-actions";

/**
 * Confirms on a button press, not on page load: mail scanners open links in
 * emails before people do, and a confirmation must be the account owner's act.
 */
export function StaffConfirmEmailForm({ token }: { token: string }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <Callout tone="success">
          Your sign-in email is now <strong>{done}</strong>. We’ve told your old address about the change.
        </Callout>
        <Link href="/ops/login" className="inline-flex h-12 items-center justify-center rounded-btn bg-primary font-semibold text-body-lg text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface">
          Sign in with your new email
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? <Callout tone="error">{error}</Callout> : null}
      <Button
        size="mobile"
        block
        loading={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await confirmStaffEmail(token);
            if (r.ok) setDone(r.data.email);
            else setError(r.error.fieldErrors?.token?.[0] ?? r.error.detail ?? "That didn’t work. Try the link again.");
          })
        }
      >
        Confirm new email
      </Button>
      {error ? (
        <p className="text-center text-body text-secondary-text">
          Links expire after 24 hours. Change your email again from <Link href="/ops/account" className="font-semibold text-accent hover:underline">My account</Link> to get a new one.
        </p>
      ) : null}
    </div>
  );
}
