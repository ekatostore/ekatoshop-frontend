"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button, Callout, DatePicker, Dialog, EmptyState, Field, Input, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { applyActionError } from "@/lib/api/form";
import { formatDateTime } from "@/lib/format/date";
import { formatGhs } from "@/lib/format/money";

import { recordSettlement } from "../actions";
import type { Settlement } from "../types";

const schema = z.object({
  paystack_settlement_id: z.string().trim().min(1, "Settlement id is required."),
  amount: z.string().trim().min(1, "Amount is required."),
  fees_deducted: z.string().optional(),
  destination: z.string().optional(),
  status: z.string().optional(),
  settled_at: z.string().min(1, "Settled date is required."),
  note: z.string().optional(),
});
type Values = z.infer<typeof schema>;
const BLANK: Values = {
  paystack_settlement_id: "", amount: "", fees_deducted: "", destination: "Paystack Balance",
  status: "success", settled_at: "", note: "",
};

/** Paystack settlement records (audit trail) - list + record. */
export function SettlementsPanel({ items, canEdit }: { items: Settlement[]; canEdit: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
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
      const res = await recordSettlement({
        ...values,
        paystack_settlement_id: values.paystack_settlement_id.trim(),
        amount: values.amount.trim(),
        settled_at: new Date(values.settled_at).toISOString(),
      });
      if (!res.ok) {
        setFormError(applyActionError(res.error, setError) ?? null);
        return;
      }
      setOpen(false);
      reset(BLANK);
      toast.success("Settlement recorded");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {canEdit ? (
        <div className="flex justify-end">
          <Button size="desktop" onClick={() => { setFormError(null); reset(BLANK); setOpen(true); }}>
            <Plus className="size-4" /> Record settlement
          </Button>
        </div>
      ) : null}

      {items.length === 0 ? (
        <EmptyState title="No settlements" description="Paystack settlement records appear here." />
      ) : (
        <TableScroll className="rounded-card border border-border-card bg-surface">
          <Table>
            <THead>
              <Tr>
                <Th>Settlement</Th>
                <Th className="text-right">Amount</Th>
                <Th className="text-right">Fees</Th>
                <Th>Destination</Th>
                <Th>Status</Th>
                <Th className="text-right">Settled</Th>
              </Tr>
            </THead>
            <TBody>
              {items.map((s) => (
                <Tr key={s.id}>
                  <Td className="font-mono text-caption">{s.paystack_settlement_id}</Td>
                  <Td className="text-right font-mono">{formatGhs(s.amount)}</Td>
                  <Td className="text-right font-mono text-secondary-text">{s.fees_deducted ? formatGhs(s.fees_deducted) : "-"}</Td>
                  <Td className="text-secondary-text">{s.destination || "-"}</Td>
                  <Td className="capitalize">{s.status || "-"}</Td>
                  <Td className="text-right whitespace-nowrap">{formatDateTime(s.settled_at)}</Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableScroll>
      )}

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Record settlement"
        footer={
          <>
            <Button intent="ghost" onClick={() => setOpen(false)} disabled={pending}>Cancel</Button>
            <Button loading={pending} onClick={handleSubmit(submit)}>Record</Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {formError ? <Callout tone="error">{formError}</Callout> : null}
          <Field label="Paystack settlement id" error={errors.paystack_settlement_id?.message}>
            {(f) => <Input {...f} {...register("paystack_settlement_id")} placeholder="SET_001" />}
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Amount" error={errors.amount?.message}>{(f) => <Input {...f} {...register("amount")} inputMode="decimal" />}</Field>
            <Field label="Fees deducted">{(f) => <Input {...f} {...register("fees_deducted")} inputMode="decimal" />}</Field>
            <Field label="Destination">{(f) => <Input {...f} {...register("destination")} />}</Field>
            <Field label="Status">{(f) => <Input {...f} {...register("status")} />}</Field>
          </div>
          <Field label="Settled at" error={errors.settled_at?.message}>{(f) => <DatePicker {...f} mode="datetime" {...register("settled_at")} />}</Field>
          <Field label="Note (optional)">{(f) => <Input {...f} {...register("note")} />}</Field>
        </div>
      </Dialog>
    </div>
  );
}
