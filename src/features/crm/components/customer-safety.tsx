"use client";

import { ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui";

import { approvePayoutNumber, unlockCustomer } from "../safety-actions";

/**
 * Shown only when something needs a person: the customer locked their account with the
 * "Not you?" link, or a new payout number's wallet name didn't match theirs.
 * Check with the customer (call the phone on the account) before pressing either button.
 */
export function CustomerSafety({ id, frozen, needsReview }: { id: string; frozen?: boolean; needsReview?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!frozen && !needsReview) return null;
  const run = (fn: () => Promise<{ ok: boolean; error?: { detail: string } }>, done: string) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.error?.detail ?? "Couldn't save");
      toast.success(done);
      router.refresh();
    });
  return (
    <section role="alert" className="flex flex-col gap-3 rounded-card border border-signal-bad/40 bg-signal-bad/5 p-4">
      <p className="flex items-center gap-2 font-bold text-body text-ink">
        <ShieldAlert className="size-4 text-signal-bad" aria-hidden /> Account safety
      </p>
      {frozen ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-body text-ink">Locked by the customer (“Not you?” link): signed out, payouts and wallet frozen.</p>
          <Button intent="secondary" size="desktop" loading={pending} onClick={() => run(() => unlockCustomer(id), "Account unlocked")}>
            Unlock account
          </Button>
        </div>
      ) : null}
      {needsReview ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-body text-ink">New payout number: the name on the wallet didn’t match. Payouts to it are on hold.</p>
          <Button intent="secondary" size="desktop" loading={pending} onClick={() => run(() => approvePayoutNumber(id), "Payout number approved")}>
            Approve payout number
          </Button>
        </div>
      ) : null}
      <p className="text-caption text-secondary-text">Call the customer on their account phone first. Both actions are recorded in the audit log.</p>
    </section>
  );
}
