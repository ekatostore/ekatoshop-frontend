"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button, Callout, Field, Input } from "@/components/ui";

import { submitPayout } from "../actions";

const schema = z.object({
  number: z
    .string()
    .trim()
    .min(1, "Enter your Mobile Money number.")
    .refine((v) => /^\+?\d{9,15}$/.test(v.replace(/\s+/g, "")), "Enter a valid Mobile Money number."),
});
type Values = z.infer<typeof schema>;

/** The single field behind a secure payout link: a new Mobile Money number. */
export function PayoutForm({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<Values>({ resolver: zodResolver(schema), mode: "onChange", defaultValues: { number: "" } });

  function submit(values: Values) {
    setError(null);
    const number = values.number.replace(/\s+/g, "");
    startTransition(async () => {
      const res = await submitPayout(token, number);
      if (!res.ok) {
        setError(res.error.detail || "This link is invalid or has expired.");
        return;
      }
      setDone(res.data.detail);
    });
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <CheckCircle2 className="size-10 text-pill-good-fg" />
        <div>
          <h1 className="font-semibold text-heading text-ink">Payout number updated</h1>
          <p className="mt-1 text-body text-secondary-text">{done}</p>
        </div>
        <p className="text-caption text-muted">You can close this page.</p>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit(submit)}>
      <div>
        <h1 className="font-semibold text-heading text-ink">Update your payout number</h1>
        <p className="mt-1 text-body text-secondary-text">
          Enter the Mobile Money number your refund should go to.
        </p>
      </div>
      {error ? <Callout tone="error">{error}</Callout> : null}
      <Field label="Mobile Money number" error={errors.number?.message}>
        {(f) => (
          <Input {...f} {...register("number")} inputMode="tel" autoComplete="tel" placeholder="024 123 4567" />
        )}
      </Field>
      <Button type="submit" size="responsive" block loading={pending} disabled={!isValid || pending}>
        Update number
      </Button>
    </form>
  );
}
