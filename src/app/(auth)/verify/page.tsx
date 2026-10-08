import { redirect } from "next/navigation";

import { AuthShell } from "@/features/auth/components/auth-shell";
import { VerifyForm, type VerifyMode } from "@/features/auth/components/verify-form";
import { heroCopy, isEmail, supportHref } from "@/features/auth/flow";
import { getPublicConfig, getPublicStats } from "@/features/auth/public-info";
import { firstParam, safeNext } from "@/features/auth/redirect";
import { toE164 } from "@/lib/format/phone";

export const metadata = { title: "Verify your number" };

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ phone?: string | string[]; email?: string | string[]; sent_to?: string | string[]; mode?: string | string[]; resend?: string | string[]; next?: string | string[] }>;
}) {
  const params = await searchParams;
  const phone = toE164(firstParam(params.phone) ?? "");
  const rawEmail = (firstParam(params.email) ?? "").trim();
  const email = isEmail(rawEmail) ? rawEmail : null;
  // Nothing (valid) to verify → the flow was entered out of order; start over.
  if (!phone && !email) redirect("/login");

  // Email codes are sign-in only.
  const mode: VerifyMode = email || firstParam(params.mode) === "login" ? "login" : "signup";
  const resend = Number.parseInt(firstParam(params.resend) ?? "0", 10);
  const target = safeNext(params.next);
  const [stats, config] = await Promise.all([getPublicStats(), getPublicConfig()]);
  const changeHref = email ? "/login/password" : mode === "signup" ? "/signup" : "/login";

  return (
    <AuthShell
      hero={heroCopy(mode === "signup" ? "signup" : "signin", config.refundSlaDays)}
      stats={stats}
      mobileBar={{ title: email ? "Check your email" : "Verify your number", backHref: changeHref }}
    >
      <VerifyForm
        phone={phone ?? ""}
        email={email}
        sentTo={typeof params.sent_to === "string" ? params.sent_to : null}
        mode={mode}
        initialResend={Number.isFinite(resend) && resend > 0 ? Math.min(resend, 600) : 0}
        next={target}
        changeHref={changeHref}
        supportHref={supportHref(config.support)}
        codeTtlMinutes={config.otpTtlMinutes}
      />
    </AuthShell>
  );
}
