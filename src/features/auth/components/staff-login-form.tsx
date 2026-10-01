"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Button, Field, Input, OtpInput, PasswordInput, ResendButton } from "@/components/ui";

import { resendStaff2fa, staffLogin, staffTwoFactor } from "../staff-actions";
import { fieldError, type ActionError } from "../types";
import { AuthFormError } from "./auth-form-error";

const credentialsSchema = z.object({
  email: z.string().trim().min(1, "Work email is required.").email("Enter a valid work email."),
  password: z.string().min(1, "Password is required."),
});
type Credentials = z.infer<typeof credentialsSchema>;

/**
 * Screens 01 + 02 in one component. Credentials (react-hook-form) first; if the
 * account has 2FA, the card swaps to the code step - an OTP / backup-code control
 * kept imperative (auto-submit, clear-on-error), carrying the pre-auth token.
 */
export function StaffLoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"credentials" | "twofa">("credentials");

  const [preAuthToken, setPreAuthToken] = useState("");
  const [maskedPhone, setMaskedPhone] = useState<string | undefined>();
  const [code, setCode] = useState("");
  const [useBackup, setUseBackup] = useState(false);
  const [resendAt, setResendAt] = useState(0);

  const [error, setError] = useState<ActionError | null>(null);
  const [pending, startTransition] = useTransition();
  const [resending, startResend] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Credentials>({
    resolver: zodResolver(credentialsSchema),
    mode: "onChange",
    defaultValues: { email: "", password: "" },
  });

  function submitCredentials(values: Credentials) {
    setError(null);
    startTransition(async () => {
      const res = await staffLogin(values.email.trim(), values.password);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (!res.data.twofaRequired) {
        router.replace(next);
        return;
      }
      setPreAuthToken(res.data.preAuthToken ?? "");
      setMaskedPhone(res.data.maskedPhone);
      setResendAt(res.data.resendAvailableIn ?? 0);
      setStep("twofa");
    });
  }

  function submitTwoFactor(value: string) {
    setError(null);
    startTransition(async () => {
      const res = await staffTwoFactor(preAuthToken, value);
      if (!res.ok) {
        setError(res.error);
        setCode("");
        return;
      }
      router.replace(next);
    });
  }

  function resend() {
    setError(null);
    startResend(async () => {
      const res = await resendStaff2fa(preAuthToken);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setResendAt(res.data.resendAvailableIn);
      if (res.data.maskedPhone) setMaskedPhone(res.data.maskedPhone);
    });
  }

  if (step === "twofa") {
    return (
      <div className="flex flex-col gap-5">
        <p className="text-body text-secondary-text">
          {useBackup ? (
            "Enter one of your backup codes."
          ) : (
            <>
              Enter the code we sent to{" "}
              <span className="font-medium text-ink">{maskedPhone ?? "your phone"}</span>.
            </>
          )}
        </p>

        <AuthFormError error={error} />

        {useBackup ? (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              submitTwoFactor(code.trim());
            }}
          >
            <Field label="Backup code">
              {(field) => (
                <Input
                  {...field}
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  invalid={Boolean(error)}
                  autoComplete="one-time-code"
                  placeholder="XXXX-XXXX"
                  autoFocus
                />
              )}
            </Field>
            <Button type="submit" size="responsive" block loading={pending} disabled={!code.trim()}>
              Verify
            </Button>
          </form>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <OtpInput
              value={code}
              onValueChange={(value) => {
                setCode(value);
                setError(null);
              }}
              onComplete={submitTwoFactor}
              invalid={Boolean(error) && error?.code !== "otp_cooldown"}
              disabled={pending}
              autoFocus
            />
            <Button
              type="button"
              size="responsive"
              block
              loading={pending}
              disabled={code.length < 6}
              onClick={() => submitTwoFactor(code)}
            >
              Verify
            </Button>
            <ResendButton availableIn={resendAt} onResend={resend} pending={resending} />
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setUseBackup((current) => !current);
            setCode("");
            setError(null);
          }}
          className="font-medium text-caption text-accent hover:underline"
        >
          {useBackup ? "Use the SMS code instead" : "Use a backup code instead"}
        </button>
      </div>
    );
  }

  const emailError = errors.email?.message ?? fieldError(error, "email");
  const passwordError = errors.password?.message ?? fieldError(error, "password");

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit(submitCredentials)}>
      <AuthFormError error={error} />

      <Field label="Work email" error={emailError}>
        {(f) => (
          <Input
            {...f}
            {...register("email")}
            type="email"
            invalid={Boolean(emailError)}
            autoComplete="username"
            inputMode="email"
            autoFocus
          />
        )}
      </Field>

      <Field
        label="Password"
        error={passwordError}
        action={
          <Link href="/ops/forgot-password" className="font-medium text-caption text-accent hover:underline">
            Forgot password?
          </Link>
        }
      >
        {(f) => (
          <Controller
            control={control}
            name="password"
            render={({ field }) => (
              <PasswordInput
                {...f}
                value={field.value}
                onChange={field.onChange}
                invalid={Boolean(passwordError)}
                autoComplete="current-password"
              />
            )}
          />
        )}
      </Field>

      <Button type="submit" size="responsive" block loading={pending}>
        Sign in
      </Button>
    </form>
  );
}
