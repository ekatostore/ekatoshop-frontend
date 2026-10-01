"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, Input } from "@/components/ui";

import { receiveLine } from "../actions";

/** Record how many units of a PO line actually arrived (short-ship check). */
export function ReceiveLine({
  lineId,
  units,
  unitsReceived,
  canEdit,
}: {
  lineId: string;
  units: number;
  unitsReceived: number | null;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(String(unitsReceived ?? units));
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!canEdit) {
    return <span className="text-caption text-secondary-text">{unitsReceived ?? "-"}</span>;
  }

  function submit() {
    setError(null);
    const n = Number.parseInt(value, 10);
    if (!Number.isFinite(n) || n < 0) {
      setError("Enter a valid number.");
      return;
    }
    startTransition(async () => {
      const res = await receiveLine(lineId, n, note.trim());
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      setOpen(false);
      toast.success(res.data.discrepancy_note ? `Received with a discrepancy: ${res.data.discrepancy_note}` : "Received");
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="text-accent hover:underline">
        {unitsReceived == null ? "Receive" : `${unitsReceived} ✎`}
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Receive units"
        description={`Ordered ${units} units on this line.`}
        footer={
          <>
            <Button intent="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button loading={pending} onClick={submit}>
              Save
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {error ? <Callout tone="error">{error}</Callout> : null}
          <Field label="Units received">
            {(f) => <Input {...f} value={value} onChange={(e) => setValue(e.target.value)} inputMode="numeric" />}
          </Field>
          <Field label="Note (optional)">
            {(f) => <Input {...f} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. 2 short" />}
          </Field>
        </div>
      </Dialog>
    </>
  );
}
