"use client";

import { useEffect, useState, useTransition } from "react";

import { Button, Callout, Dialog, Input } from "@/components/ui";
import { confirmStepUp, startStepUp } from "@/features/account/security-actions";

/** "Confirm it's you" on a new device (new address or a big wallet spend). Then checkout continues. */
export function StepUpDialog({ open, onClose, onConfirmed }: { open: boolean; onClose: () => void; onConfirmed: () => void }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => {
    if (!open || sentTo) return;
    start(async () => {
      const r = await startStepUp();
      if (r.ok) setSentTo(r.data.masked_phone);
      else setError(r.error.detail);
    });
  }, [open, sentTo]);
  if (!open) return null;
  function confirm() {
    start(async () => {
      const r = await confirmStepUp(code.trim());
      if (!r.ok) return setError(r.error.detail);
      setCode("");
      onConfirmed();
    });
  }
  return (
    <Dialog
      open
      onClose={() => { if (!pending) onClose(); }}
      title="Confirm it’s you"
      footer={
        <>
          <Button intent="ghost" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button intent="primary" onClick={confirm} loading={pending} disabled={code.trim().length < 4}>Confirm and pay</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-body text-secondary-text">
          You’re on a new device, so for your safety we’ve texted a code{sentTo ? ` to ${sentTo}` : ""}. This only happens once on this device.
        </p>
        <Input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit code" />
        {error ? <Callout tone="error">{error}</Callout> : null}
      </div>
    </Dialog>
  );
}
