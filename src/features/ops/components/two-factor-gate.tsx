"use client";

import { ShieldAlert } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Two-step verification is required for every staff member (STAFF_2FA_REQUIRED). Until
 * it's on, everything in Ops redirects to Account, where it's set up; the API refuses
 * the rest anyway ("two_factor_required").
 */
export function TwoFactorGate({ required }: { required: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const onAccount = pathname.startsWith("/ops/account");
  useEffect(() => {
    if (required && !onAccount) router.replace("/ops/account?setup=2fa");
  }, [required, onAccount, router]);
  if (!required) return null;
  return (
    <div role="alert" className="mb-4 flex items-start gap-3 rounded-card border border-signal-warn/40 bg-signal-warn/10 px-4 py-3">
      <ShieldAlert className="mt-0.5 size-5 shrink-0 text-signal-warn" aria-hidden />
      <div className="text-body text-ink">
        <p className="font-semibold">Turn on two-step verification to continue</p>
        <p className="text-secondary-text">
          Every Ekatostore staff account needs it, because Ops can move money. Set it up under Security below (an authenticator app is safest), then carry on.
        </p>
      </div>
    </div>
  );
}
