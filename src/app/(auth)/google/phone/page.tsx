import { AuthShell } from "@/features/auth/components/auth-shell";
import { GooglePhoneForm } from "@/features/auth/components/google-phone-form";
import { heroCopy } from "@/features/auth/flow";
import { getPublicConfig, getPublicStats } from "@/features/auth/public-info";
import { safeNext } from "@/features/auth/redirect";

export const metadata = { title: "Confirm your number" };

/** After Google: confirm a phone before the account is linked or created. */
export default async function GooglePhonePage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const target = safeNext((await searchParams).next);
  const [stats, config] = await Promise.all([getPublicStats(), getPublicConfig()]);
  return (
    <AuthShell hero={heroCopy("signup", config.refundSlaDays)} stats={stats} mobileBar={{ title: "Confirm your number", backHref: "/login" }}>
      <GooglePhoneForm next={target} termsUrl={config.termsUrl} />
    </AuthShell>
  );
}
