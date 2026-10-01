"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Button, Field, Input, PasswordInput, PhoneInput } from "@/components/ui";
import { assessPassword } from "@/lib/auth/password";
import { toE164 } from "@/lib/format/phone";

import { acceptStaffInvite } from "../staff-actions";
import { fieldError, type ActionError } from "../types";
import { AuthFormError } from "./auth-form-error";

const schema = z.object({
  full_name: z.string().trim().min(1, "Enter your name."),
  password: z
    .string()
    .refine((v) => assessPassword(v).meetsMinimum, "Password doesn't meet the minimum requirements."),
  phone_2fa: z
    .string()
    .optional()
    .refine((v) => !v || !v.trim() || Boolean(toE164(v)), "Enter a valid mobile number."),
});
type Values = z.infer<typeof schema>;

/** Screen 04 - accept an invite: name, password, optional 2FA number. */
export function InviteAcceptForm({ token }: { token: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<ActionError | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: { full_name: "", password: "", phone_2fa: "" },
  });

  function submit(values: Values) {
    setFormError(null);
    const phoneE164 = values.phone_2fa?.trim() ? toE164(values.phone_2fa) : null;
    startTransition(async () => {
      const res = await acceptStaffInvite({
        token,
        full_name: values.full_name.trim(),
        password: values.password,
        ...(phoneE164 ? { phone_2fa: phoneE164 } : {}),
      });
      if (!res.ok) {
        setFormError(res.error);
        return;
      }
      router.replace("/ops");
    });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit(submit)}>
      <AuthFormError error={formError} />

      <Field label="Full name" error={errors.full_name?.message ?? fieldError(formError, "full_name")}>
        {(f) => <Input {...f} {...register("full_name")} autoComplete="name" autoFocus />}
      </Field>

      <Field label="Create a password" error={errors.password?.message ?? fieldError(formError, "password")}>
        {(f) => (
          <Controller
            control={control}
            name="password"
            render={({ field }) => (
              <PasswordInput
                {...f}
                value={field.value}
                onChange={field.onChange}
                invalid={Boolean(fieldError(formError, "password"))}
                showStrength
                showRules
                autoComplete="new-password"
              />
            )}
          />
        )}
      </Field>

      <Field
        label="2FA mobile number (optional)"
        hint="Add one now to protect your account, or set it up later."
        error={errors.phone_2fa?.message ?? fieldError(formError, "phone_2fa")}
      >
        {(f) => (
          <Controller
            control={control}
            name="phone_2fa"
            render={({ field, fieldState }) => (
              <PhoneInput
                {...f}
                value={field.value ?? ""}
                onValueChange={field.onChange}
                invalid={fieldState.invalid}
              />
            )}
          />
        )}
      </Field>

      <Button type="submit" size="responsive" block loading={pending} disabled={!isValid || pending}>
        Accept invite &amp; sign in
      </Button>
    </form>
  );
}
