import { AuthShell } from "@/features/auth/components/auth-shell";
import { VerifyEmail } from "@/features/auth/components/verify-email";
import { heroCopy } from "@/features/auth/flow";
import { getPublicConfig } from "@/features/auth/public-info";
import { firstParam } from "@/features/auth/redirect";
import { hasSession } from "@/lib/auth/session";

export const metadata = { title: "Confirm your email", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * The confirmation link's landing page: <PUBLIC_SHOP_URL>/verify-email?token=…
 * Open to everyone (the link may be opened signed out, on another device).
 * The token is handed over exactly as the URL carries it - it contains `:`.
 */
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string | string[]; resend?: string | string[] }> }) {
  const params = await searchParams;
  const token = firstParam(params.token) || null;
  const [config, signedIn] = await Promise.all([getPublicConfig(), hasSession("customer")]);

  return (
    <AuthShell hero={heroCopy("signin", config.refundSlaDays)} mobileBar={{ title: "Confirm your email", backHref: "/" }}>
      <VerifyEmail token={token} signedIn={signedIn} resendMode={firstParam(params.resend) === "1"} />
    </AuthShell>
  );
}
