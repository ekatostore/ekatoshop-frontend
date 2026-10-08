"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Button, Field, PhoneInput } from "@/components/ui";
import { toE164 } from "@/lib/format/phone";

import { startCustomerAuth } from "../actions";
import { useChallenge } from "../turnstile";
import type { ActionError } from "../types";
import { AuthFormError } from "./auth-form-error";
import { SmsConsentNote } from "./sms-consent";

const schema = z.object({
  phone: z.string().refine((v) => Boolean(toE164(v)), "Enter a valid Ghana mobile number."),
});
type Values = z.infer<typeof schema>;

/**
 * Sign in or create an account - one number field; the backend decides
 * whether that's a sign-in (code sent), an unfinished sign-up (code resent)
 * or a new buyer (→ Create account with the number filled in).
 */
export function PhoneEntryForm({ next }: { next: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<ActionError | null>(null);
  const [pending, startTransition] = useTransition();
  const withChallenge = useChallenge();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), mode: "onChange", defaultValues: { phone: "" } });

  function onward(action: string, resend: number, e164: string, sentTo?: string | null) {
    const query = new URLSearchParams({ phone: e164 });
    if (next !== "/") query.set("next", next);
    if (action === "signup") {
      router.push(`/signup?${query}`);
      return;
    }
    query.set("mode", action === "login" ? "login" : "signup");
    query.set("resend", String(resend));
    if (sentTo) query.set("sent_to", sentTo);          // emailed (a country we can't text)
    router.push(`/verify?${query}`);
  }

  function submit(values: Values) {
    setFormError(null);
    const e164 = toE164(values.phone) as string;
    startTransition(async () => {
      const res = await withChallenge((token) => startCustomerAuth(e164, token));
      if (!res.ok) {
        setFormError(res.error);
        return;
      }
      onward(res.data.action, res.data.resendAvailableIn, e164, res.data.codeChannel === "email" ? res.data.sentTo : null);
    });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit(submit)}>
      <AuthFormError error={formError} />
      <Field label="Phone number" error={errors.phone?.message}>
        {(slot) => (
          <Controller
            control={control}
            name="phone"
            render={({ field, fieldState }) => (
              <PhoneInput
                {...slot}
                value={field.value}
                onValueChange={field.onChange}
                invalid={fieldState.invalid}
              />
            )}
          />
        )}
      </Field>
      <SmsConsentNote />
      <Button type="submit" size="mobile" block loading={pending} className="lg:h-11">
        Send code
      </Button>
    </form>
  );
}
