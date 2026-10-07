"use client";

import { ShieldCheck } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Input } from "@/components/ui";

import { confirmPayoutChange, type PayoutState, startPayoutChange } from "../payout-actions";

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/**
 * Payout number: refunds always go back to where the money came from; this number is only
 * for exceptions. Changing it needs a verified wallet + a code to your phone, and is held
 * 48 hours (your old number gets a "Not you?" text).
 */
export function PayoutNumberCard({ state }: { state: PayoutState }) {
  const [walletId, setWalletId] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const held = state.hold_until && new Date(state.hold_until) > new Date();
  const choices = state.wallets.filter((w) => !w.current);

  function send(id: string) {
    setError(null);
    setWalletId(id);
    start(async () => {
      const r = await startPayoutChange(id);
      if (!r.ok) return setError(r.error.detail);
      setSentTo(r.data.masked_phone);
    });
  }
  function confirm() {
    if (!walletId) return;
    start(async () => {
      const r = await confirmPayoutChange(walletId, code.trim());
      if (!r.ok) return setError(r.error.detail);
      toast.success(r.data.needs_review ? "Saved - we'll check it before using it" : "Saved - usable in 48 hours");
      setWalletId(null);
      setSentTo(null);
      setCode("");
    });
  }

  return (
    <section aria-labelledby="payout-number" className="rounded-card border border-border-card bg-surface p-4">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-4 text-secondary-text" aria-hidden />
        <h2 id="payout-number" className="font-bold text-body text-ink">Payout number</h2>
        <span className="ml-auto font-mono text-body text-ink">{state.masked ?? "Not set"}</span>
      </div>
      <p className="mt-1 text-caption text-secondary-text">Refunds go back to the card or MoMo wallet you paid with. This number is only used when that isn’t possible.</p>
      {state.frozen ? <Callout tone="error" className="mt-3">Your account is locked for your safety. Contact support to unlock it.</Callout> : null}
      {!state.frozen && state.needs_review ? <Callout tone="warn" className="mt-3">We’re checking this number because the name on the wallet didn’t match yours.</Callout> : null}
      {!state.frozen && held ? <p className="mt-2 text-caption text-signal-warn">New number - usable from {when(state.hold_until as string)}.</p> : null}

      {!state.frozen && !sentTo ? (
        choices.length ? (
          <div className="mt-3 flex flex-col gap-2">
            <p className="text-caption text-muted">Change to one of your verified wallets:</p>
            {choices.map((w) => (
              <Button key={w.id} intent="secondary" size="desktop" loading={pending && walletId === w.id} onClick={() => send(w.id)} className="justify-between">
                <span className="font-mono">{w.masked}</span> <span className="text-caption uppercase">{w.provider}</span>
              </Button>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-caption text-muted">To change it, first add and verify a MoMo wallet under Payment methods.</p>
        )
      ) : null}
      {sentTo ? (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-body text-ink">Enter the code we texted to {sentTo}.</p>
          <div className="flex gap-2">
            <Input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit code" className="flex-1" />
            <Button intent="primary" loading={pending} disabled={code.trim().length < 4} onClick={confirm}>Confirm</Button>
          </div>
        </div>
      ) : null}
      {error ? <Callout tone="error" className="mt-3">{error}</Callout> : null}
    </section>
  );
}
