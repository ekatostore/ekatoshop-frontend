"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Button, Callout, Field, PasswordInput } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { assessPassword } from "@/lib/auth/password";

import { confirmStaffReset } from "../staff-actions";
import type { ActionError } from "../types";
import { AuthFormError } from "./auth-form-error";

const schema = z.object({
  password: z
    .string()
    .refine((v) => assessPassword(v).meetsMinimum, "Password doesn't meet the minimum requirements."),
});
type Values = z.infer<typeof schema>;

/** Screen 03b - set a new password from the emailed token (no auto-login). */
export function StaffResetConfirmForm({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<ActionError | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    control,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<Values>({ resolver: zodResolver(schema), mode: "onChange", defaultValues: { password: "" } });

  function submit(values: Values) {
    setFormError(null);
    startTransition(async () => {
      const res = await confirmStaffReset(token, values.password);
      if (!res.ok) {
        setFormError(res.error);
        return;
      }
      setDone(true);
    });
  }

  if (done) {
    return (
      <div className="flex flex-col gap-5">
        <Callout tone="success" title="Password updated">
          For your security we signed out every device. Sign in with your new password.
        </Callout>
        <Link href="/ops/login" className={buttonVariants({ size: "responsive", block: true })}>
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit(submit)}>
      <AuthFormError error={formError} />
      <Field label="New password" error={errors.password?.message}>
        {(f) => (
          <Controller
            control={control}
            name="password"
            render={({ field }) => (
              <PasswordInput
                {...f}
                value={field.value}
                onChange={field.onChange}
                invalid={formError?.code === "invalid_token"}
                showStrength
                showRules
                autoComplete="new-password"
                autoFocus
              />
            )}
          />
        )}
      </Field>
      <Button type="submit" size="responsive" block loading={pending} disabled={!isValid || pending}>
        Set new password
      </Button>
    </form>
  );
}
