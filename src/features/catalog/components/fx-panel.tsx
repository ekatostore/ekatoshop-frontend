"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button, Callout, DatePicker, Dialog, EmptyState, Field, Input, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { applyActionError } from "@/lib/api/form";
import { formatDate } from "@/lib/format/date";

import { createFxRate, deleteFxRate } from "../actions";
import type { FxRate } from "../types";

const schema = z.object({
  date: z.string().min(1, "Date is required."),
  cny_to_ghs: z.string().trim().min(1, "Rate is required."),
  buffer_pct: z.string().optional(),
});
type Values = z.infer<typeof schema>;
const BLANK: Values = { date: "", cny_to_ghs: "", buffer_pct: "2.00" };

export function FxPanel({ items, canEdit }: { items: FxRate[]; canEdit: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: BLANK });

  function submit(values: Values) {
    setFormError(null);
    startTransition(async () => {
      const res = await createFxRate({
        date: values.date,
        cny_to_ghs: values.cny_to_ghs.trim(),
        buffer_pct: values.buffer_pct?.trim() || undefined,
      });
      if (!res.ok) {
        setFormError(applyActionError(res.error, setError) ?? null);
        return;
      }
      setOpen(false);
      reset(BLANK);
      toast.success("FX rate added");
      router.refresh();
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      const res = await deleteFxRate(id);
      if (!res.ok) toast.error(res.error.detail);
      else router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {canEdit ? (
        <div className="flex justify-end">
          <Button size="desktop" onClick={() => { reset(BLANK); setFormError(null); setOpen(true); }}><Plus className="size-4" /> New FX rate</Button>
        </div>
      ) : null}

      {items.length === 0 ? (
        <EmptyState title="No FX rates" description="Add a CNY→GHS rate - campaigns need one to publish." />
      ) : (
        <TableScroll className="rounded-card border border-border-card bg-surface">
          <Table>
            <THead>
              <Tr><Th>Date</Th><Th className="text-right">CNY→GHS</Th><Th className="text-right">Buffer %</Th><Th className="text-right">Effective</Th><Th>Source</Th>{canEdit ? <Th /> : null}</Tr>
            </THead>
            <TBody>
              {items.map((item) => (
                <Tr key={item.id}>
                  <Td className="whitespace-nowrap">{formatDate(item.date)}</Td>
                  <Td className="text-right font-mono">{item.cny_to_ghs}</Td>
                  <Td className="text-right font-mono">{item.buffer_pct ?? "-"}</Td>
                  <Td className="text-right font-mono font-medium">{item.effective_rate ?? "-"}</Td>
                  <Td className="text-secondary-text">{item.source ?? "-"}</Td>
                  {canEdit ? (
                    <Td className="text-right">
                      <button type="button" onClick={() => remove(item.id)} disabled={pending} aria-label="Delete" className="text-secondary-text hover:text-danger"><Trash2 className="size-4" /></button>
                    </Td>
                  ) : null}
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableScroll>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="New FX rate"
        footer={<><Button intent="ghost" onClick={() => setOpen(false)} disabled={pending}>Cancel</Button><Button loading={pending} onClick={handleSubmit(submit)}>Add</Button></>}>
        <div className="flex flex-col gap-3">
          {formError ? <Callout tone="error">{formError}</Callout> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Date" error={errors.date?.message}>{(f) => <DatePicker {...f} mode="date" {...register("date")} />}</Field>
            <Field label="CNY → GHS" error={errors.cny_to_ghs?.message}>{(f) => <Input {...f} {...register("cny_to_ghs")} inputMode="decimal" placeholder="1.8600" />}</Field>
          </div>
          <Field label="Buffer %" error={errors.buffer_pct?.message}>{(f) => <Input {...f} {...register("buffer_pct")} inputMode="decimal" />}</Field>
        </div>
      </Dialog>
    </div>
  );
}
