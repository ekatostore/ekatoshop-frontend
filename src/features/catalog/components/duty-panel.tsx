"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button, Callout, Checkbox, Dialog, EmptyState, Field, Input, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { applyActionError } from "@/lib/api/form";

import { deleteDutyClass, saveDutyClass } from "../actions";
import type { DutyClass } from "../types";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  duty_rate: z.string().trim().min(1, "Duty rate is required."),
  applies_to: z.string().optional(),
  included_in_landed_cost: z.boolean(),
});
type Values = z.infer<typeof schema>;
const BLANK: Values = { name: "", duty_rate: "", applies_to: "", included_in_landed_cost: true };

export function DutyPanel({ items, canEdit }: { items: DutyClass[]; canEdit: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: BLANK });

  function start(item?: DutyClass) {
    setFormError(null);
    setEditing(item?.id ?? null);
    reset(
      item
        ? {
            name: item.name,
            duty_rate: item.duty_rate,
            applies_to: item.applies_to ?? "",
            included_in_landed_cost: item.included_in_landed_cost ?? true,
          }
        : BLANK,
    );
    setOpen(true);
  }

  function submit(values: Values) {
    setFormError(null);
    startTransition(async () => {
      const res = await saveDutyClass(
        { ...values, name: values.name.trim(), duty_rate: values.duty_rate.trim() },
        editing ?? undefined,
      );
      if (!res.ok) {
        setFormError(applyActionError(res.error, setError) ?? null);
        return;
      }
      setOpen(false);
      toast.success("Saved");
      router.refresh();
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      const res = await deleteDutyClass(id);
      if (!res.ok) toast.error(res.error.detail);
      else router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {canEdit ? (
        <div className="flex justify-end">
          <Button size="desktop" onClick={() => start()}><Plus className="size-4" /> New duty class</Button>
        </div>
      ) : null}

      {items.length === 0 ? (
        <EmptyState title="No duty classes" description="Add one to drive landed-cost duty." />
      ) : (
        <TableScroll className="rounded-card border border-border-card bg-surface">
          <Table>
            <THead>
              <Tr><Th>Name</Th><Th className="text-right">Duty %</Th><Th>Applies to</Th><Th>In landed cost</Th>{canEdit ? <Th /> : null}</Tr>
            </THead>
            <TBody>
              {items.map((item) => (
                <Tr key={item.id}>
                  <Td className="font-medium text-ink">{item.name}</Td>
                  <Td className="text-right font-mono">{item.duty_rate}</Td>
                  <Td className="text-secondary-text">{item.applies_to || "-"}</Td>
                  <Td>{item.included_in_landed_cost ? "Yes" : "No"}</Td>
                  {canEdit ? (
                    <Td className="text-right">
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => start(item)} aria-label="Edit" className="text-secondary-text hover:text-ink"><Pencil className="size-4" /></button>
                        <button type="button" onClick={() => remove(item.id)} disabled={pending} aria-label="Delete" className="text-secondary-text hover:text-danger"><Trash2 className="size-4" /></button>
                      </div>
                    </Td>
                  ) : null}
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableScroll>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title={editing ? "Edit duty class" : "New duty class"}
        footer={<><Button intent="ghost" onClick={() => setOpen(false)} disabled={pending}>Cancel</Button><Button loading={pending} onClick={handleSubmit(submit)}>Save</Button></>}>
        <div className="flex flex-col gap-3">
          {formError ? <Callout tone="error">{formError}</Callout> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" error={errors.name?.message}>{(f) => <Input {...f} {...register("name")} />}</Field>
            <Field label="Duty rate (%)" error={errors.duty_rate?.message}>{(f) => <Input {...f} {...register("duty_rate")} inputMode="decimal" />}</Field>
          </div>
          <Field label="Applies to" error={errors.applies_to?.message}>{(f) => <Input {...f} {...register("applies_to")} placeholder="e.g. laptops, IT" />}</Field>
          <Controller control={control} name="included_in_landed_cost" render={({ field }) => (
            <Checkbox checked={field.value} onChange={(e) => field.onChange(e.target.checked)}>Include in landed cost</Checkbox>
          )} />
        </div>
      </Dialog>
    </div>
  );
}
