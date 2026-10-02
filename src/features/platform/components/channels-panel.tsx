"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button, Callout, Checkbox, Dialog, EmptyState, Field, Input, Pill, Select, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { applyActionError } from "@/lib/api/form";

import { deleteChannel, saveChannel } from "../actions";
import { channelStatus } from "../channel-status";
import type { ChannelConfig } from "../types";

const schema = z.object({
  channel: z.enum(["sms", "push", "whatsapp", "email"]),
  provider: z.string().optional(),
  cost: z.string().optional(),
  use_for: z.string().optional(),
  is_active: z.boolean(),
});
type Values = z.infer<typeof schema>;
const BLANK: Values = { channel: "sms", provider: "", cost: "", use_for: "", is_active: true };

export function ChannelsPanel({ items, canEdit }: { items: ChannelConfig[]; canEdit: boolean }) {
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

  function start(item?: ChannelConfig) {
    setFormError(null);
    setEditing(item?.id ?? null);
    reset(
      item
        ? {
            channel: item.channel,
            provider: item.provider ?? "",
            cost: item.cost ?? "",
            use_for: item.use_for ?? "",
            is_active: item.is_active ?? true,
          }
        : BLANK,
    );
    setOpen(true);
  }

  function submit(values: Values) {
    setFormError(null);
    startTransition(async () => {
      const res = await saveChannel(values, editing ?? undefined);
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
      const res = await deleteChannel(id);
      if (!res.ok) toast.error(res.error.detail);
      else router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {canEdit ? <div className="flex justify-end"><Button size="desktop" onClick={() => start()}><Plus className="size-4" /> New channel</Button></div> : null}

      {items.length === 0 ? (
        <EmptyState title="No channel configs" description="Configure SMS / push / WhatsApp / email providers." />
      ) : (
        <TableScroll className="rounded-card border border-border-card bg-surface">
          <Table>
            <THead><Tr><Th>Channel</Th><Th>Provider</Th><Th className="text-right">Cost</Th><Th>Use for</Th><Th>Status</Th>{canEdit ? <Th /> : null}</Tr></THead>
            <TBody>
              {items.map((item) => (
                <Tr key={item.id}>
                  <Td className="font-medium text-ink capitalize">{item.channel}</Td>
                  <Td className="text-secondary-text">{item.provider || "-"}</Td>
                  <Td className="text-right font-mono">{item.cost ?? "-"}</Td>
                  <Td className="text-secondary-text">{item.use_for || "-"}</Td>
                  <Td>{(() => { const st = channelStatus(item); return <Pill tone={st.tone}>{st.label}</Pill>; })()}</Td>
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

      <Dialog open={open} onClose={() => setOpen(false)} title={editing ? "Edit channel" : "New channel"}
        footer={<><Button intent="ghost" onClick={() => setOpen(false)} disabled={pending}>Cancel</Button><Button loading={pending} onClick={handleSubmit(submit)}>Save</Button></>}>
        <div className="flex flex-col gap-3">
          {formError ? <Callout tone="error">{formError}</Callout> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Channel" error={errors.channel?.message}>{(f) => (
              <Select {...f} {...register("channel")}>
                <option value="sms">SMS</option><option value="push">Push</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option>
              </Select>
            )}</Field>
            <Field label="Provider">{(f) => <Input {...f} {...register("provider")} />}</Field>
            <Field label="Cost">{(f) => <Input {...f} {...register("cost")} inputMode="decimal" />}</Field>
            <Field label="Use for">{(f) => <Input {...f} {...register("use_for")} placeholder="receipts" />}</Field>
          </div>
          <Controller control={control} name="is_active" render={({ field }) => {
            // An unconnected channel that's off can't be switched on (switching off always works).
            const current = items.find((i) => i.id === editing);
            const locked = current?.connected === false && !current.is_active;
            return (
              <div className="flex flex-col gap-1">
                <Checkbox checked={field.value} disabled={locked} onChange={(e) => field.onChange(e.target.checked)}>Active</Checkbox>
                {locked ? (
                  <p className="text-caption text-secondary-text">
                    No provider is set up for this channel yet, so it can’t be switched on. Its messages would never be delivered.
                  </p>
                ) : null}
              </div>
            );
          }} />
        </div>
      </Dialog>
    </div>
  );
}
