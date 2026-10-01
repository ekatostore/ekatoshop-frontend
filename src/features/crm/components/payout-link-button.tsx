"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { sendPayoutLink } from "../actions";

/** "Send link" - texts the buyer a secure link to set or change their refund payout number. */
export function PayoutLinkButton({ customerId, label = "Send link" }: { customerId: string; label?: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await sendPayoutLink(customerId);
          if (res.ok) toast.success("Payout link sent");
          else toast.error(res.error.detail);
        })
      }
      className="font-sans font-semibold text-accent hover:underline disabled:opacity-50"
    >
      {pending ? "Sending…" : label}
    </button>
  );
}
