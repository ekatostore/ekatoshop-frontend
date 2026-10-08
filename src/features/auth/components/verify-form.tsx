"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button, OtpInput, ResendButton } from "@/components/ui";

import { requestCustomerOtp, requestEmailOtp, resendVerification, verifyCustomerOtp, verifyCustomerPhone, verifyEmailOtp } from "../actions";
import { useChallenge } from "../turnstile";
import { attemptsSentence, codePhaseFor, formatPhoneIntl, lockDeadline } from "../flow";
import { clearSignupDraft } from "../signup-draft";
import type { ActionError } from "../types";
import { useWebOtp } from "../use-web-otp";
import { AuthFormError } from "./auth-form-error";
import { AuthHeading, InfoCard } from "./auth-shell";
import { LockedPanel, ResendRow } from "./code-states";

export type VerifyMode = "signup" | "login";

/**
 * Code entry for both codes a buyer can be sent - the sign-up verification
 * code and the sign-in code. States (all from the designs):
 *   entry    "Enter the code", countdown to resend, why-we-ask card
 *   wrong    "That code didn't work", red boxes kept, attempts left, Try again
 *   expired  "That code has expired", Send a new code
 *   locked   "Too many attempts" panel with the time it lifts
 * Auto-submits on the sixth digit; on Android the code can fill itself (WebOTP).
 */
export function VerifyForm({
  phone,
  email = null,
  sentTo = null,
  mode,
  initialResend,
  next,
  changeHref,
  supportHref,
  codeTtlMinutes,
}: {
  /** E.164 - ignored when `email` is set. */
  phone: string;
  /** Sign-in code sent by email (verified addresses only). */
  email?: string | null;
  /** A phone's code that went by EMAIL (countries we can't text): the masked address. */
  sentTo?: string | null;
  mode: VerifyMode;
  initialResend: number;
  next: string;
  changeHref: string;
  supportHref: string | null;
  codeTtlMinutes: number;
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<ActionError | null>(null);
  const [lockedUntil, setLockedUntil] = useState<Date | null>(null);
  const [resend, setResend] = useState({ seconds: initialResend, nonce: 0 });
  const [pending, startTransition] = useTransition();
  const [resending, startResend] = useTransition();
  const withChallenge = useChallenge();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const otpRef = useRef<HTMLInputElement>(null);
  const firstRender = useRef(true);

  const phase = lockedUntil ? "locked" : codePhaseFor(error);
  const byEmail = Boolean(email) && mode === "login";
  const intl = byEmail ? (email as string) : (sentTo ?? formatPhoneIntl(phone));

  // Announce state changes: move focus to the new heading (not on first paint - the code box has it).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (phase !== "entry" && phase !== "error") headingRef.current?.focus();
  }, [phase]);

  function verify(value: string) {
    if (pending || value.length < 6) return;
    setError(null);
    startTransition(async () => {
      const res = byEmail
        ? await verifyEmailOtp(email as string, value)
        : mode === "signup"
          ? await verifyCustomerPhone(phone, value)
          : await verifyCustomerOtp(phone, value);
      if (res.ok) {
        if (mode === "signup") clearSignupDraft();
        router.replace(next);
        return;
      }
      if (res.error.code === "code_locked") {
        setLockedUntil(lockDeadline(res.error, new Date()) ?? new Date(Date.now() + 15 * 60_000));
        setCode("");
        return;
      }
      setError(res.error);
      // Wrong code: keep the digits on screen (red) until "Try again". Anything else: clear.
      if (res.error.code !== "invalid_code") setCode("");
    });
  }

  function sendNewCode() {
    startResend(async () => {
      const res = await withChallenge((token) =>
        byEmail
          ? requestEmailOtp(email as string, token)
          : mode === "signup"
            ? resendVerification(phone, token)
            : requestCustomerOtp(phone, token),
      );
      if (res.ok) {
        setError(null);
        setLockedUntil(null);
        setCode("");
        setResend((r) => ({ seconds: res.data.resendAvailableIn, nonce: r.nonce + 1 }));
        otpRef.current?.focus();
        return;
      }
      if (res.error.code === "otp_cooldown" && res.error.resendAvailableIn) {
        setResend((r) => ({ seconds: res.error.resendAvailableIn ?? 0, nonce: r.nonce + 1 }));
      }
      setError(res.error);
    });
  }

  function tryAgain() {
    setError(null);
    setCode("");
    otpRef.current?.focus();
  }

  useWebOtp(phase === "entry" && !pending, (value) => {
    setCode(value);
    verify(value);
  });

  if (phase === "locked" && lockedUntil) {
    return (
      <LockedPanel
        until={lockedUntil}
        phone={intl}
        context={mode}
        changeHref={changeHref}
        supportHref={supportHref}
        onUnlocked={sendNewCode}
        resending={resending}
        changeLabel={byEmail ? "Use a different email" : "Use a different number"}
      />
    );
  }

  const heading =
    phase === "wrong"
      ? { title: "That code didn’t work", subtitle: <>Wrong code. {attemptsSentence(error?.attemptsRemaining, mode === "signup" ? "verification" : "sign-in")}</>, tone: "danger" as const }
      : phase === "expired"
        ? { title: "That code has expired", subtitle: <>Codes last {codeTtlMinutes} minutes. We’ll send a new one to {intl}.</>, tone: "muted" as const }
        : {
            title: mode === "signup" ? "Enter the 6-digit code" : "Enter the code",
            subtitle: (
              <>
                Sent by {byEmail || sentTo ? "email" : "SMS"} to <span className="break-all text-ink">{intl}</span>.{" "}
                <Link href={changeHref} className="whitespace-nowrap font-semibold text-accent hover:underline">
                  {byEmail ? "Use a different email" : "Change number"}
                </Link>
              </>
            ),
            tone: "muted" as const,
          };

  return (
    <div className="flex flex-col gap-5">
      <AuthHeading ref={headingRef} title={heading.title} subtitle={heading.subtitle} subtitleTone={heading.tone} />

      {phase === "error" ? <AuthFormError error={error} /> : null}

      <div className="flex flex-col items-center gap-3">
        <OtpInput
          ref={otpRef}
          value={code}
          onValueChange={(value) => {
            setCode(value);
            if (phase === "wrong" || phase === "error") setError(null);
          }}
          onComplete={verify}
          invalid={phase === "wrong"}
          disabled={pending || phase === "expired"}
          autoFocus
        />
        {phase !== "expired" ? (
          <ResendRow>
            <ResendButton key={resend.nonce} availableIn={resend.seconds} onResend={sendNewCode} pending={resending} />
          </ResendRow>
        ) : null}
      </div>

      {phase === "wrong" ? (
        <Button size="mobile" block onClick={tryAgain} className="lg:h-11">
          Try again
        </Button>
      ) : phase === "expired" ? (
        <Button size="mobile" block loading={resending} onClick={sendNewCode} className="lg:h-11">
          Send a new code
        </Button>
      ) : (
        <Button size="mobile" block loading={pending} disabled={code.length < 6} onClick={() => verify(code)} className="lg:h-11">
          Verify
        </Button>
      )}

      {phase === "wrong" || phase === "expired" ? (
        supportHref ? (
          <a href={supportHref} target="_blank" rel="noopener noreferrer" className="self-center font-semibold text-accent text-body-lg hover:underline">
            Get help signing in
          </a>
        ) : null
      ) : byEmail ? (
        <InfoCard title="Can’t see it?">
          Check your spam or promotions folder. The code comes from Ekatostore and expires in {codeTtlMinutes} minutes.
        </InfoCard>
      ) : mode === "signup" ? (
        <InfoCard title="Why verify?">
          This number receives target-reached alerts and any Mobile Money refunds. We never ask for your PIN here.
        </InfoCard>
      ) : (
        <InfoCard title="Why we need your number">
          It’s how we tell you the moment a group target is met, and where Mobile Money refunds go if a campaign fails.
        </InfoCard>
      )}
    </div>
  );
}
