import { ShieldCheck } from "lucide-react";
import Link from "next/link";

/** Account (desktop): the way into Security - devices, sign out everywhere, recent changes. */
export function SecurityCard() {
  return (
    <section aria-labelledby="security-card" className="rounded-card border border-border-card bg-surface p-4">
      <h2 id="security-card" className="font-bold text-body text-ink">Security</h2>
      <p className="mt-1 text-caption text-secondary-text">
        See the devices signed in to your account, sign out of one or all of them, and check recent changes.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          href="/account/security"
          className="inline-flex h-10 items-center gap-2 rounded-btn border border-border-card px-3 font-semibold text-body text-ink hover:bg-background-modal"
        >
          <ShieldCheck className="size-4" aria-hidden /> Devices and sign-out
        </Link>
      </div>
    </section>
  );
}
