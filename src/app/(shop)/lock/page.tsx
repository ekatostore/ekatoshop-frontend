import { LockAccount } from "@/features/account/components/lock-account";

export const metadata = { title: "Lock my account", robots: { index: false, follow: false } };

/** "Not you?" link from an SMS: works signed out. */
export default async function LockPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 py-8">
      <h1 className="font-bold text-ink text-title">Lock my account</h1>
      <LockAccount token={t ?? ""} />
    </div>
  );
}
