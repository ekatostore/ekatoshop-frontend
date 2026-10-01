import { ResetFlow } from "@/features/auth/components/reset-flow";
import { supportHref } from "@/features/auth/flow";
import { getPublicConfig, getPublicStats } from "@/features/auth/public-info";
import { firstParam, safeNext } from "@/features/auth/redirect";
import { toE164 } from "@/lib/format/phone";

export const metadata = { title: "Reset your password" };

/** Forgot password - the flow draws its own frame (the phone's top bar changes per step). */
export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; phone?: string | string[] }> }) {
  const params = await searchParams;
  const [stats, config] = await Promise.all([getPublicStats(), getPublicConfig()]);
  return (
    <ResetFlow
      next={safeNext(params.next)}
      initialPhone={toE164(firstParam(params.phone) ?? "") ?? ""}
      stats={stats}
      refundSlaDays={config.refundSlaDays}
      supportHref={supportHref(config.support, "Hi, I need help resetting my Ekatostore password.")}
      codeTtlMinutes={config.otpTtlMinutes}
      passwordPolicy={config.passwordPolicy}
      emailEnabled={config.features.emailCode}
    />
  );
}
