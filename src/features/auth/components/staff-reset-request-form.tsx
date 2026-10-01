"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button, Callout, Field, Input } from "@/components/ui";

import { requestStaffReset } from "../staff-actions";
import type { ActionError } from "../types";
import { AuthFormError } from "./auth-form-error";

const schema = z.object({
  email: z.string().trim().min(1, "Work email is required.").email("Enter a valid work email."),
});
type Values = z.infer<typeof schema>;

/** Screen 03a - request a reset link by email (enumeration-safe success copy). */
export function StaffResetRequestForm() {
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<ActionError | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<Values>({ resolver: zodResolver(schema), mode: "onChange", defaultValues: { email: "" } });

  function submit(values: Values) {
    setFormError(null);
    startTransition(async () => {
      const res = await requestStaffReset(values.email.trim());
      if (!res.ok) {
        setFormError(res.error);
        return;
      }
      setSent(true);
    });
  }

  if (sent) {
    return (
      <Callout tone="success" title="Check your email">
        If an account exists for that address, we&apos;ve sent a reset link. It expires shortly, so
        use it soon.
      </Callout>
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit(submit)}>
      <AuthFormError error={formError} />
      <Field label="Work email" error={errors.email?.message}>
        {(field) => (
          <Input
            {...field}
            {...register("email")}
            type="email"
            autoComplete="username"
            inputMode="email"
            autoFocus
          />
        )}
      </Field>
      <Button type="submit" size="responsive" block loading={pending} disabled={!isValid || pending}>
        Send reset link
      </Button>
    </form>
  );
}
