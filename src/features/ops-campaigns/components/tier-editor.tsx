"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button, Callout, Input, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { formatGhs } from "@/lib/format/money";

import { createTier, deleteTier } from "../actions";
import type { AdminTier } from "../types";

const schema = z.object({
  label: z.string().trim().min(1),
  unit_price: z.string().trim().min(1),
  min_qty: z.string().optional(),
  max_qty: z.string().optional(),
});
type Values = z.infer<typeof schema>;

/** Add / remove price tiers. Frozen once the first buyer pays (`locked`). */
export function TierEditor({
  campaignId,
  tiers,
  locked,
  canEdit,
}: {
  campaignId: string;
  tiers: AdminTier[];
  locked: boolean;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { isValid },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: { label: "", unit_price: "", min_qty: "", max_qty: "" },
  });

  const sorted = [...tiers].sort((a, b) => a.sequence - b.sequence);
  const editable = canEdit && !locked;

  function add(values: Values) {
    startTransition(async () => {
      const res = await createTier({
        campaign: campaignId,
        label: values.label.trim(),
        sequence: sorted.length + 1,
        unit_price_ghs: values.unit_price.trim(),
        min_quantity: values.min_qty ? Number.parseInt(values.min_qty, 10) : null,
        max_quantity: values.max_qty ? Number.parseInt(values.max_qty, 10) : null,
        is_active: true,
      });
      if (!res.ok) {
        toast.error(res.error.detail);
        return;
      }
      reset();
      router.refresh();
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      const res = await deleteTier(id);
      if (!res.ok) {
        toast.error(res.error.detail);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {locked ? (
        <Callout tone="info">Tiers are locked - a buyer has already paid on this campaign.</Callout>
      ) : null}

      {sorted.length > 0 ? (
        <TableScroll className="rounded-box border border-border-hairline">
          <Table>
            <THead>
              <Tr>
                <Th>Tier</Th>
                <Th className="text-right">Price</Th>
                <Th className="text-right">Min</Th>
                <Th className="text-right">Max</Th>
                {editable ? <Th className="text-right">·</Th> : null}
              </Tr>
            </THead>
            <TBody>
              {sorted.map((tier) => (
                <Tr key={tier.id}>
                  <Td>{tier.label}</Td>
                  <Td className="text-right font-mono">{formatGhs(tier.unit_price_ghs)}</Td>
                  <Td className="text-right tabular-nums">{tier.min_quantity ?? "-"}</Td>
                  <Td className="text-right tabular-nums">{tier.max_quantity ?? "-"}</Td>
                  {editable ? (
                    <Td className="text-right">
                      <button
                        type="button"
                        onClick={() => remove(tier.id)}
                        disabled={pending}
                        aria-label={`Remove ${tier.label}`}
                        className="text-secondary-text hover:text-danger disabled:opacity-50"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </Td>
                  ) : null}
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableScroll>
      ) : (
        <p className="text-body text-secondary-text">No tiers yet. Add at least one to publish.</p>
      )}

      {editable ? (
        <form className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto]" onSubmit={handleSubmit(add)}>
          <Input {...register("label")} placeholder="Tier name" />
          <Input {...register("unit_price")} placeholder="Price ₵" inputMode="decimal" className="sm:w-28" />
          <Input {...register("min_qty")} placeholder="Min" inputMode="numeric" className="sm:w-20" />
          <Input {...register("max_qty")} placeholder="Max" inputMode="numeric" className="sm:w-20" />
          <Button type="submit" intent="ghost" loading={pending} disabled={!isValid || pending}>
            <Plus className="size-4" /> Add
          </Button>
        </form>
      ) : null}
    </div>
  );
}
