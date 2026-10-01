import { cookies } from "next/headers";
import Link from "next/link";

import { AuthShell, OrDivider } from "@/features/auth/components/auth-shell";
import { GoogleButton } from "@/features/auth/components/google-button";
import { SignupForm } from "@/features/auth/components/signup-form";
import { heroCopy } from "@/features/auth/flow";
import { getPublicConfig, getPublicStats } from "@/features/auth/public-info";
import { firstParam, safeNext } from "@/features/auth/redirect";
import { toE164 } from "@/lib/format/phone";

export const metadata = { title: "Create account" };

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ phone?: string | string[]; next?: string | string[]; ref?: string | string[] }>;
}) {
  const params = await searchParams;
  const target = safeNext(params.next);
  const phone = toE164(firstParam(params.phone) ?? "") ?? "";
  // A code in the link wins; else the one remembered from a shared link (proxy cookie).
  const referral = (firstParam(params.ref) ?? (await cookies()).get("eka_ref")?.value ?? "").trim().slice(0, 32);
  const [stats, config] = await Promise.all([getPublicStats(), getPublicConfig()]);
  const signinHref = target === "/" ? "/login/password" : `/login/password?next=${encodeURIComponent(target)}`;

  return (
    <AuthShell
      hero={heroCopy("signup", config.refundSlaDays)}
      stats={stats}
      mobileBar={{ title: "Create account", backHref: "/login" }}
      title="Create your account"
      mobileTitle="Join Ekatostore"
      subtitle="Group prices, order tracking and automatic refunds. Takes about a minute."
      footer={
        <>
          Already have an account?{" "}
          <Link href={signinHref} className="font-semibold text-accent hover:underline">Sign in</Link>
        </>
      }
    >
      <SignupForm initialPhone={phone} initialReferral={referral} next={target} termsUrl={config.termsUrl} passwordPolicy={config.passwordPolicy} />
      {config.googleClientId ? (
        <>
          <OrDivider />
          <GoogleButton clientId={config.googleClientId} next={target} context="signup" />
        </>
      ) : null}
    </AuthShell>
  );
}
