import Link from "next/link";

import { buttonVariants } from "@/components/ui/variants";
import { AuthShell, OrDivider } from "@/features/auth/components/auth-shell";
import { GoogleButton } from "@/features/auth/components/google-button";
import { PhoneEntryForm } from "@/features/auth/components/phone-entry-form";
import { heroCopy } from "@/features/auth/flow";
import { getPublicConfig, getPublicStats } from "@/features/auth/public-info";
import { safeNext } from "@/features/auth/redirect";
import { cn } from "@/lib/cn";

export const metadata = { title: "Sign in or create an account" };

/**
 * The front door (designs: welcome - mobile + desktop). Phone first: the
 * backend decides sign-in vs sign-up from the number. Browsing needs no
 * account; password users have a link. Google shows when the backend has it
 * switched on (shop/config → google_client_id).
 */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const target = safeNext((await searchParams).next);
  const [stats, config] = await Promise.all([getPublicStats(), getPublicConfig()]);
  const passwordHref = target === "/" ? "/login/password" : `/login/password?next=${encodeURIComponent(target)}`;

  return (
    <AuthShell
      hero={heroCopy("start", config.refundSlaDays)}
      stats={stats}
      mobileHero
      title="Sign in or create an account"
      subtitle="We text a 6-digit code. The same number receives your refunds."
      footer={
        <p className="text-caption text-muted">
          By continuing you accept the{" "}
          {config.termsUrl ? (
            <a href={config.termsUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-ink">group-buy terms</a>
          ) : (
            "group-buy terms"
          )}
          , the{" "}
          <Link href="/refund-policy" className="underline hover:text-ink">refund policy</Link> and the{" "}
          <Link href="/privacy" className="underline hover:text-ink">privacy policy</Link>.
        </p>
      }
    >
      <PhoneEntryForm next={target} />
      <OrDivider />
      <div className="flex flex-col gap-2.5">
        {config.googleClientId ? <GoogleButton clientId={config.googleClientId} next={target} context="signin" /> : null}
        <Link href="/browse" className={cn(buttonVariants({ intent: "ghost", size: "mobile", block: true }), "lg:h-11")}>
          Browse without an account
        </Link>
      </div>
      <p className="text-center text-body text-secondary-text">
        Have a password?{" "}
        <Link href={passwordHref} className="font-semibold text-accent hover:underline">Sign in with it</Link>
      </p>
    </AuthShell>
  );
}
