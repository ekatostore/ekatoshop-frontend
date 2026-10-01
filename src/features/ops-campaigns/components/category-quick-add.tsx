"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Button, Callout, Dialog, Field, Input } from "@/components/ui";
import { saveCategory } from "@/features/catalog/actions";
import { applyActionError } from "@/lib/api/form";

import type { ResourceOption } from "../types";
import { ResourcePicker } from "./resource-picker";

const schema = z.object({
  name: z.string().trim().min(1, "Category name is required."),
  duty_class: z.string().min(1, "Pick a duty class."),
});
type Values = z.infer<typeof schema>;

/** Inline category creation (react-hook-form + zod). A category needs a duty
 *  class; duty classes themselves are managed in Catalog. */
export function CategoryQuickAdd({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (option: ResourceOption) => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const [dutyLabel, setDutyLabel] = useState<string | undefined>(undefined);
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
    defaultValues: { name: "", duty_class: "" },
  });

  function submit(values: Values) {
    setFormError(null);
    start(async () => {
      const res = await saveCategory({ name: values.name.trim(), duty_class: values.duty_class });
      if (!res.ok) {
        setFormError(applyActionError(res.error, setError) ?? null);
        return;
      }
      onCreated({ id: res.data.id, label: values.name.trim() });
      reset();
      setDutyLabel(undefined);
    });
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New category"
      footer={
        <>
          <Button intent="ghost" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button loading={pending} onClick={handleSubmit(submit)}>
            Create category
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {formError ? <Callout tone="error">{formError}</Callout> : null}
        <Field label="Name" error={errors.name?.message}>
          {(f) => <Input {...f} {...register("name")} autoFocus />}
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-caption font-medium text-secondary-text">Duty class</span>
          <Controller
            control={control}
            name="duty_class"
            render={({ field }) => (
              <ResourcePicker
                endpoint="/api/v1/catalog/duty-classes/"
                mapOption={(r) => ({
                  id: String(r.id),
                  label: String(r.name ?? ""),
                  sublabel: r.duty_rate != null ? `${r.duty_rate}% duty` : undefined,
                })}
                value={field.value}
                selectedLabel={dutyLabel}
                onSelect={(opt) => {
                  field.onChange(opt?.id ?? "");
                  setDutyLabel(opt?.label);
                }}
                placeholder="Search duty classes"
                createLabel="Manage duty classes"
                createHref="/ops/catalog?tab=duty"
              />
            )}
          />
          {errors.duty_class?.message ? (
            <span className="text-caption text-danger">{errors.duty_class.message}</span>
          ) : null}
        </div>
      </div>
    </Dialog>
  );
}
