import Link from "next/link";

import { Callout } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { OpsAuthShell } from "@/features/auth/components/ops-auth-shell";
import { firstParam, safeNext } from "@/features/auth/redirect";

export const metadata = { title: "Session expired" };

/**
 * Where the data layer sends a staff member on a 401 `session_expired`. Public
 * (excluded from the route gate) so it renders with no cookie. Carries `next`
 * through so they land back where they were after signing in.
 */
export default async function SessionExpiredPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const next = safeNext(firstParam((await searchParams).next), "staff");
  const loginHref = next === "/ops" ? "/ops/login" : `/ops/login?next=${encodeURIComponent(next)}`;

  return (
    <OpsAuthShell title="Session expired">
      <div className="flex flex-col gap-5">
        <Callout tone="warn" title="You've been signed out">
          To keep money and customer details safe, Ops signs you out after a period of inactivity. Sign in again to pick up where you left off.
        </Callout>
        <Link href={loginHref} className={buttonVariants({ size: "responsive", block: true })}>
          Sign in again
        </Link>
      </div>
    </OpsAuthShell>
  );
}
