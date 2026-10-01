import Link from "next/link";

import { AuthShell } from "@/features/auth/components/auth-shell";
import { PasswordLoginForm } from "@/features/auth/components/password-login-form";
import { heroCopy } from "@/features/auth/flow";
import { getPublicConfig, getPublicStats } from "@/features/auth/public-info";
import { firstParam, safeNext } from "@/features/auth/redirect";
import { toE164 } from "@/lib/format/phone";

export const metadata = { title: "Sign in" };

export default async function PasswordLoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; phone?: string | string[] }> }) {
  const params = await searchParams;
  const target = safeNext(params.next);
  const phone = toE164(firstParam(params.phone) ?? "") ?? "";
  const [stats, config] = await Promise.all([getPublicStats(), getPublicConfig()]);
  const signupHref = target === "/" ? "/signup" : `/signup?next=${encodeURIComponent(target)}`;

  return (
    <AuthShell
      hero={heroCopy("signin", config.refundSlaDays)}
      stats={stats}
      mobileBar={{ title: "Sign in", backHref: "/login" }}
      title="Sign in"
      mobileTitle="Welcome back"
      subtitle="Use the phone number or email you signed up with."
      footer={
        <>
          New here?{" "}
          <Link href={signupHref} className="font-semibold text-accent hover:underline">Create an account</Link>
        </>
      }
    >
      <PasswordLoginForm next={target} initialPhone={phone} emailCodeEnabled={config.features.emailCode} />
    </AuthShell>
  );
}
