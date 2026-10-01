import Link from "next/link";

import { Callout } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { OpsAuthShell } from "@/features/auth/components/ops-auth-shell";

export const metadata = { title: "No access" };

/**
 * The 403 screen. Unlike the auth pages this is *protected* (not excluded from
 * the route gate): you have to be a signed-in staff member to be told you lack
 * access to a particular area. Console pages redirect here when
 * `can(me, area)` is false.
 */
export default function NoAccessPage() {
  return (
    <main className="flex min-h-dvh flex-col bg-lp-bg text-lp-ink">
      <div className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="eka-rise w-full max-w-[26rem] rounded-[20px] border border-lp-border bg-lp-surface p-6 shadow-[0_1px_2px_rgb(11_19_36/0.04),0_20px_48px_-28px_rgb(11_19_36/0.28)] sm:p-8">
          <OpsAuthShell title="No access">
            <div className="flex flex-col gap-5">
              <Callout tone="error" title="You don't have access to this">
                Your role doesn&apos;t include this area. If you think that&apos;s wrong, ask an
                owner to update your permissions.
              </Callout>
              <Link href="/ops" className={buttonVariants({ size: "responsive", block: true })}>
                Back to console
              </Link>
            </div>
          </OpsAuthShell>
        </div>
      </div>
    </main>
  );
}
