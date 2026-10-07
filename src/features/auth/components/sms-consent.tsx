import Link from "next/link";

/**
 * SMS consent, shown under every phone field that texts a code (carriers check for it when
 * verifying our sender number). Links to the SMS sections of the Terms and Privacy Policy.
 */
export function SmsConsentNote() {
  return (
    <p className="-mt-1 text-caption text-secondary-text leading-5">
      By continuing, you agree to receive one-time codes and order updates by SMS from Ekatostore. Message and data
      rates may apply. Reply STOP to opt out, HELP for help. See our{" "}
      <Link href="/terms#text-messages" className="font-semibold text-accent hover:underline">Terms</Link> and{" "}
      <Link href="/privacy#text-messages" className="font-semibold text-accent hover:underline">Privacy Policy</Link>.
    </p>
  );
}
