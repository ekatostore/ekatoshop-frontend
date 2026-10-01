"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Checkbox, Dialog, Field, Input } from "@/components/ui";

import { saveTemplate } from "../actions";
import { CHANNEL_LABEL } from "../sms";

const TRIGGERS = [
  "campaign.moq_reached",
  "campaign.t_minus_24h",
  "campaign.cancelled",
  "order.paid",
  "payment.failed",
  "shipment.stage_change",
  "refund.completed",
  "refund.failed",
];

/** "+ New template" - created as a draft, then opened in the editor. */
export function NewTemplateButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState("");
  const [channels, setChannels] = useState<string[]>(["sms"]);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, startTransition] = useTransition();
  const keyOk = /^[a-z][a-z0-9_]{2,63}$/.test(key);

  function create() {
    setError(null);
    setFieldErrors({});
    startTransition(async () => {
      const res = await saveTemplate({ key, name: name.trim() || key, trigger_event: trigger.trim(), channels, state: "draft" });
      if (!res.ok) {
        setError(res.error.detail);
        setFieldErrors(res.error.fieldErrors ?? {});
        return;
      }
      toast.success(`${key} created as a draft`);
      setOpen(false);
      router.push(`/ops/messaging?template=${res.data.id}`);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="desktop" className="w-full sm:w-auto" onClick={() => setOpen(true)}>
        + New template
      </Button>
      <Dialog
        open={open}
        onClose={pending ? () => undefined : () => setOpen(false)}
        hideClose
        size="md"
        title="New template"
        description="Starts as a draft. Nothing sends until you switch it to Live."
        footer={
          <>
            <Button intent="ghost" size="desktop" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button size="desktop" loading={pending} disabled={!keyOk || channels.length === 0} onClick={create}>
              Create draft
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {error && Object.keys(fieldErrors).length === 0 ? <Callout tone="error">{error}</Callout> : null}
          <Field quiet label="Key" hint="Lower-case with underscores, e.g. closing_soon_24h." error={fieldErrors.key?.[0] ?? (key && !keyOk ? "Use a–z, 0–9 and _, starting with a letter." : undefined)}>
            {(f) => <Input {...f} value={key} onChange={(e) => setKey(e.target.value.toLowerCase().replace(/\s+/g, "_"))} className="font-mono" />}
          </Field>
          <Field quiet label="Description" hint="Shown under the key, e.g. “Nudge near-MOQ campaigns”.">
            {(f) => <Input {...f} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Field quiet label="Trigger event" hint="Leave empty for manual sends.">
            {(f) => (
              <>
                <Input {...f} list="template-triggers" value={trigger} onChange={(e) => setTrigger(e.target.value)} className="font-mono" />
                <datalist id="template-triggers">
                  {TRIGGERS.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1 font-medium text-label text-secondary-text">Channels</legend>
            <div className="flex flex-wrap gap-4">
              {["sms", "push", "whatsapp"].map((c) => (
                <Checkbox
                  key={c}
                  size="compact"
                  checked={channels.includes(c)}
                  onChange={(e) => setChannels((list) => (e.target.checked ? [...list, c] : list.filter((x) => x !== c)))}
                >
                  {CHANNEL_LABEL[c]}
                </Checkbox>
              ))}
            </div>
          </fieldset>
        </div>
      </Dialog>
    </>
  );
}
