
import { OpsAuthShell } from "@/features/auth/components/ops-auth-shell";
import { StaffLoginForm } from "@/features/auth/components/staff-login-form";
import { safeNext } from "@/features/auth/redirect";

export const metadata = { title: "Ops sign in" };

export default async function OpsLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const target = safeNext(next, "staff");

  return (
    <OpsAuthShell title="Sign in" subtitle="Ekatostore operations console.">
      <StaffLoginForm next={target} />
    </OpsAuthShell>
  );
}
