"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Button, Callout, Dialog, Field, Input } from "@/components/ui";
import { CountrySelect } from "@/components/ui/country-select";
import { saveSupplier } from "@/features/catalog/actions";
import { applyActionError } from "@/lib/api/form";

import type { ResourceOption } from "../types";

const schema = z.object({
  company_name: z.string().trim().min(1, "Company name is required."),
  country: z.string().optional(),
});
type Values = z.infer<typeof schema>;

/** Minimal inline supplier creation (react-hook-form + zod). Richer fields live
 *  in Catalog → Suppliers. */
export function SupplierQuickAdd({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (option: ResourceOption) => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const {
    register,
    handleSubmit,
    control,
    setError,
    reset,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { company_name: "", country: "" },
  });

  function submit(values: Values) {
    setFormError(null);
    start(async () => {
      const res = await saveSupplier({
        company_name: values.company_name.trim(),
        ...(values.country ? { country: values.country } : {}),
      });
      if (!res.ok) {
        setFormError(applyActionError(res.error, setError) ?? null);
        return;
      }
      onCreated({ id: res.data.id, label: values.company_name.trim(), sublabel: values.country || undefined });
      reset();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New supplier"
      description="Add the essentials now; complete the full profile in Catalog later."
      footer={
        <>
          <Button intent="ghost" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button loading={pending} onClick={handleSubmit(submit)}>Create supplier</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {formError ? <Callout tone="error">{formError}</Callout> : null}
        <Field label="Company name" error={errors.company_name?.message}>
          {(f) => <Input {...f} {...register("company_name")} autoFocus />}
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="font-medium text-caption text-secondary-text">Country (optional)</span>
          <Controller
            control={control}
            name="country"
            render={({ field }) => <CountrySelect value={field.value ?? ""} onChange={field.onChange} />}
          />
        </div>
      </div>
    </Dialog>
  );
}
