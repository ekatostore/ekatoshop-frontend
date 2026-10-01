import Link from "next/link";

import { OpsAuthShell } from "@/features/auth/components/ops-auth-shell";
import { StaffResetRequestForm } from "@/features/auth/components/staff-reset-request-form";

export const metadata = { title: "Reset password" };

export default function OpsForgotPasswordPage() {
  return (
    <OpsAuthShell
      title="Reset your password"
      subtitle="We'll email you a link to set a new one."
      footer={
        <Link href="/ops/login" className="font-medium text-accent hover:underline">
          Back to sign in
        </Link>
      }
    >
      <StaffResetRequestForm />
    </OpsAuthShell>
  );
}
