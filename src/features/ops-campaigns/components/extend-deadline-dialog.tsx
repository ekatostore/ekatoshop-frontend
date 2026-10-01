"use client";

import { addDays, addHours, format, parseISO } from "date-fns";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Checkbox, DatePicker, Dialog, Field, Input, OptionGrid } from "@/components/ui";

import { extendDeadline } from "../actions";
import { closesLabel, shortCode } from "../metrics";
import type { CampaignAdmin } from "../types";

type Choice = "48h" | "5d" | "7d" | "pick";

const OPTIONS = [
  { value: "48h" as const, label: "+48h", hint: "default" },
  { value: "5d" as const, label: "+5d" },
  { value: "7d" as const, label: "+7d" },
  { value: "pick" as const, label: "Pick date" },
];

/** `Date` → the `datetime-local` input value in the browser's zone. */
function toLocalInput(date: Date): string {
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

/**
 * Extend a live campaign's deadline (wireframe 11). Presets add to the
 * current close; Pick date takes any later time. Held funds stay where they
 * are; ticking the box re-notifies committed buyers.
 * POST campaigns/{id}/extend-deadline/.
 */
export function ExtendDeadlineDialog({
  open,
  onClose,
  campaign,
  variant = "modal",
}: {
  open: boolean;
  onClose: () => void;
  campaign: CampaignAdmin;
  variant?: "modal" | "sheet";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [choice, setChoice] = useState<Choice>("48h");
  const [picked, setPicked] = useState("");
  const [reason, setReason] = useState("");
  const [notify, setNotify] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  const current = useMemo(() => parseISO(campaign.deadline), [campaign.deadline]);

  useEffect(() => {
    if (open) {
      setNow(new Date());
      setChoice("48h");
      setPicked(toLocalInput(addDays(current, 3)));
      setError(null);
    }
  }, [open, current]);

  const next = useMemo(() => {
    switch (choice) {
      case "48h":
        return addHours(current, 48);
      case "5d":
        return addDays(current, 5);
      case "7d":
        return addDays(current, 7);
      default: {
        const d = picked ? new Date(picked) : null;
        return d && !Number.isNaN(d.getTime()) ? d : null;
      }
    }
  }, [choice, current, picked]);

  const tooEarly = next !== null && next.getTime() <= current.getTime();
  const left = closesLabel(campaign.deadline, now, false);
  const buyers = campaign.participants_count;

  function submit() {
    if (!next || tooEarly) return;
    setError(null);
    startTransition(async () => {
      const res = await extendDeadline(campaign.id, next.toISOString(), reason.trim(), notify);
      if (!res.ok) {
        setError(res.error.fieldErrors?.deadline?.[0] ?? res.error.fieldErrors?.new_deadline?.[0] ?? res.error.detail);
        return;
      }
      toast.success(`Deadline moved to ${format(next, "d MMM HH:mm")}`);
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={pending ? () => undefined : onClose}
      variant={variant}
      size="lg"
      hideClose
      title={`Extend deadline - #${shortCode(campaign.code)}`}
      description={`At ${campaign.committed_units} of ${campaign.moq_target} units with ${left.tone === "closed" ? "no time" : left.label} left. Extending keeps held funds in place and re-notifies buyers.`}
      footer={
        <>
          <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button size="desktop" loading={pending} disabled={!next || tooEarly} onClick={submit}>
            {next ? `Extend to ${format(next, "d MMM")}` : "Extend deadline"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <Callout tone="error">{error}</Callout> : null}
        {campaign.extensions_used > 0 ? (
          <Callout tone="warn">
            Already extended {campaign.extensions_used}× from {format(parseISO(campaign.original_deadline ?? campaign.deadline), "d MMM")}. The
            backend refuses once the extension limit in Settings is reached.
          </Callout>
        ) : null}

        <OptionGrid label="Extend by" options={OPTIONS} value={choice} onValueChange={setChoice} />

        {choice === "pick" ? (
          <Field quiet label="New close" error={tooEarly ? "Pick a time after the current close." : undefined}>
            {(f) => (
              <DatePicker
                {...f}
                mode="datetime"
                min={toLocalInput(addHours(current, 1))}
                value={picked}
                onChange={(e) => setPicked(e.target.value)}
              />
            )}
          </Field>
        ) : null}

        <div className="flex items-center justify-between gap-3 text-body">
          <span className="text-secondary-text">New close</span>
          <span className="font-mono text-body-lg text-ink">{next ? format(next, "d MMM HH:mm") : "-"}</span>
        </div>

        <Field quiet label="Reason (logged, not shown to buyers)">
          {(f) => (
            <Input
              {...f}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Close to MOQ, strong last-24h pace"
            />
          )}
        </Field>

        <Checkbox size="compact" checked={notify} onChange={(e) => setNotify(e.target.checked)} disabled={buyers === 0}>
          Tell the {buyers} committed {buyers === 1 ? "buyer" : "buyers"} (template{" "}
          <span className="font-mono text-accent">deadline_extended</span>)
        </Checkbox>
      </div>
    </Dialog>
  );
}
