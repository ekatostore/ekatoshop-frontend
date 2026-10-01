"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button, Callout, Field, Input, Textarea } from "@/components/ui";
import { applyActionError } from "@/lib/api/form";

import { createSupportThread } from "../actions";

const schema = z.object({
  subject: z.string().trim().min(1, "Subject is required."),
  body: z.string().trim().min(1, "Message is required."),
});
type Values = z.infer<typeof schema>;

/** Subject + first message in one step. */
export function NewSupportForm({ defaultOrder }: { defaultOrder?: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isValid },
  } = useForm<Values>({ resolver: zodResolver(schema), mode: "onChange", defaultValues: { subject: "", body: "" } });

  function submit(values: Values) {
    setFormError(null);
    startTransition(async () => {
      const res = await createSupportThread({
        subject: values.subject.trim(),
        body: values.body.trim(),
        order: defaultOrder ?? null,
      });
      if (!res.ok) {
        setFormError(applyActionError(res.error, setError) ?? null);
        return;
      }
      router.push(`/support/${res.data.id}`);
    });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit(submit)}>
      {formError ? <Callout tone="error">{formError}</Callout> : null}
      <Field label="Subject" error={errors.subject?.message}>
        {(f) => <Input {...f} {...register("subject")} placeholder="What do you need help with?" />}
      </Field>
      <Field label="Message" error={errors.body?.message}>
        {(f) => (
          <Textarea {...f} {...register("body")} placeholder="Tell us what's going on…" className="min-h-28" />
        )}
      </Field>
      <Button type="submit" block loading={pending} disabled={!isValid || pending}>
        Send message
      </Button>
    </form>
  );
}
