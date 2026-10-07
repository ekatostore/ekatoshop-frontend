"use client";

import { Download, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import { Button, Callout, Input } from "@/components/ui";
import { customerLogout } from "@/features/auth/actions";

import { confirmDeleteAccount, startDeleteAccount } from "../security-actions";

/** Ghana Data Protection Act: download my data; delete my account (after a code). */
export function YourDataCard() {
  const [stage, setStage] = useState<"idle" | "code">("idle");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function begin() {
    setError(null);
    start(async () => {
      const r = await startDeleteAccount();
      if (!r.ok) return setError(r.error.detail);
      setSentTo(r.data.masked_phone);
      setStage("code");
    });
  }
  function confirm() {
    start(async () => {
      const r = await confirmDeleteAccount(code.trim());
      if (!r.ok) return setError(r.error.detail);
      await customerLogout();
      window.location.href = "/";
    });
  }
  return (
    <section aria-labelledby="your-data" className="rounded-card border border-border-card bg-surface p-4">
      <h2 id="your-data" className="font-bold text-body text-ink">Your data</h2>
      <p className="mt-1 text-caption text-secondary-text">Download everything we hold about you, or delete your account.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href="/account/export" className="inline-flex h-10 items-center gap-2 rounded-btn border border-border-card px-3 font-semibold text-body text-ink hover:bg-background-modal">
          <Download className="size-4" aria-hidden /> Download my data
        </a>
        {stage === "idle" ? (
          <Button intent="ghost" size="desktop" loading={pending} onClick={begin} className="text-signal-bad">
            <Trash2 className="size-4" aria-hidden /> Delete my account
          </Button>
        ) : null}
      </div>
      {stage === "code" ? (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-body text-ink">
            This can’t be undone. Your saved details are erased; order records stay (anonymised) for accounting. Enter the code we texted to {sentTo}.
          </p>
          <div className="flex gap-2">
            <Input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit code" className="flex-1" />
            <Button intent="danger" loading={pending} disabled={code.trim().length < 4} onClick={confirm}>Delete</Button>
          </div>
        </div>
      ) : null}
      {error ? <Callout tone="error" className="mt-3">{error}</Callout> : null}
    </section>
  );
}
