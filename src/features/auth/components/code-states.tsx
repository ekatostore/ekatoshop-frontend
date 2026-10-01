"use client";

import { format } from "date-fns";
import Link from "next/link";
import { useEffect, useMemo, type ReactNode } from "react";

import { Button } from "@/components/ui";
import { useCountdown } from "@/hooks/use-countdown";

import { AuthHeading } from "./auth-shell";

/**
 * "Too many attempts" (design: verify code - locked). Replaces the code
 * screen while verification is paused. Shows the clock time it lifts, and
 * once it has, offers a fresh code instead of leaving the buyer stuck.
 */
export function LockedPanel({
  until,
  phone,
  context,
  changeHref,
  supportHref,
  onUnlocked,
  resending = false,
  changeLabel = "Use a different number",
}: {
  until: Date;
  /** "+233 24 551 7788". */
  phone: string;
  context: "signup" | "login" | "reset";
  changeHref: string;
  supportHref: string | null;
  onUnlocked: () => void;
  resending?: boolean;
  changeLabel?: string;
}) {
  // Fixed per lock (not per render) - the countdown re-renders every second.
  const seconds = useMemo(() => Math.max(0, Math.ceil((until.getTime() - Date.now()) / 1000)), [until]);
  const { secondsLeft, start } = useCountdown(seconds);
  useEffect(() => start(seconds), [seconds, start]);
  const minutes = Math.max(1, Math.round(seconds / 60));

  const reassurance =
    context === "signup"
      ? "Nothing was charged and no account was created yet."
      : "Your account, orders and held funds are safe.";
  const what = context === "reset" ? "Password reset" : context === "login" ? "Sign-in" : "Verification";

  return (
    <div className="flex flex-col gap-5">
      <span aria-hidden className="grid size-12 place-items-center rounded-full bg-callout-warn font-bold text-callout-warn-fg text-heading">
        !
      </span>
      <AuthHeading
        title="Too many attempts"
        subtitle={
          <>
            {what} for {phone} is paused for {minutes === 15 ? "15 minutes" : `about ${minutes} minute${minutes === 1 ? "" : "s"}`}. {reassurance}
          </>
        }
      />
      <div className="flex items-center justify-between rounded-box bg-surface px-4 py-3.5 ring-1 ring-border-hairline lg:bg-table-head">
        <span className="text-body text-secondary-text">{secondsLeft > 0 ? "Try again at" : "You can try again now"}</span>
        {secondsLeft > 0 ? (
          <time dateTime={until.toISOString()} className="font-mono font-semibold text-body-lg text-ink">
            {format(until, "HH:mm")}
          </time>
        ) : null}
      </div>
      <div className="flex flex-col gap-2.5">
        {secondsLeft === 0 ? (
          <Button size="mobile" block loading={resending} onClick={onUnlocked}>
            Send a new code
          </Button>
        ) : null}
        <Link href={changeHref} className="inline-flex h-btn-mobile items-center justify-center rounded-btn border border-border bg-surface font-semibold text-ink text-title hover:bg-background-mobile">
          {changeLabel}
        </Link>
        {supportHref && secondsLeft > 0 ? (
          <a href={supportHref} target="_blank" rel="noopener noreferrer" className="inline-flex h-btn-mobile items-center justify-center rounded-btn bg-primary font-semibold text-primary-foreground text-title hover:bg-primary/90">
            Chat with support
          </a>
        ) : null}
      </div>
    </div>
  );
}

/** "Resend code in 0:24" / "Resend code" / optional "Call me instead", in one row. */
export function ResendRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-body">{children}</div>;
}
