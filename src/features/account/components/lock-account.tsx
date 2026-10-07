"use client";

import { useState } from "react";

import { Button, Callout } from "@/components/ui";

/** Signs out every device and freezes payouts and wallet spending until support checks. */
export function LockAccount({ token }: { token: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">(token ? "idle" : "error");
  async function lock() {
    setState("busy");
    try {
      const r = await fetch("/api/v1/shop/security/lock/", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ token }),
      });
      setState(r.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  }
  if (state === "done") {
    return (
      <Callout tone="success">
        Locked. You’ve been signed out everywhere and payouts and wallet spending are frozen. Our support team will contact you to check it’s really you.
      </Callout>
    );
  }
  if (state === "error") return <Callout tone="error">This link is invalid or has expired. Contact support and we’ll lock your account for you.</Callout>;
  return (
    <>
      <p className="text-body text-secondary-text">
        Use this if a change to your account wasn’t you. Every device is signed out, and no money can leave your account until we’ve checked with you.
      </p>
      <Button intent="danger" loading={state === "busy"} onClick={() => void lock()}>Lock my account</Button>
    </>
  );
}
