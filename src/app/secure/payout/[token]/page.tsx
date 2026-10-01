import { Card, CardBody } from "@/components/ui";
import { PayoutForm } from "@/features/secure/components/payout-form";

export const metadata = { title: "Update payout number", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function SecurePayoutPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <main className="grid min-h-dvh place-items-center bg-background-modal p-4">
      <div className="w-full max-w-sm">
        <p className="mb-4 text-center font-semibold text-title text-ink">ekatostore</p>
        <Card>
          <CardBody>
            <PayoutForm token={token} />
          </CardBody>
        </Card>
        <p className="mt-4 text-center text-caption text-muted">
          This is a secure, single-use link. If it&apos;s expired, ask us to send a new one.
        </p>
      </div>
    </main>
  );
}
