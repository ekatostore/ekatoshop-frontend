"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";

import { Button, Field, OtpInput, PasswordInput, PhoneInput, ResendButton } from "@/components/ui";
import { assessPassword, type PasswordPolicy } from "@/lib/auth/password";
import { cn } from "@/lib/cn";
import { formatAsYouType, toE164 } from "@/lib/format/phone";

import { confirmCustomerReset, getResetOptions, requestCustomerReset, verifyCustomerResetCode, type ResetChannel } from "../actions";
import { useChallenge } from "../turnstile";
import { attemptsSentence, codePhaseFor, formatPhoneIntl, REVOKED_KEY, heroCopy, lockDeadline, resolveResetStep, type ResetStep } from "../flow";
import type { PublicStats } from "../public-info";
import { fieldError, type ActionError } from "../types";
import { useWebOtp } from "../use-web-otp";
import { AuthFormError } from "./auth-form-error";
import { AuthHeading, AuthShell } from "./auth-shell";
import { LockedPanel, ResendRow } from "./code-states";
import { SmsConsentNote } from "./sms-consent";

/** Errors from confirm that mean "the code is the problem" → send the buyer back to it. */
const CODE_ERRORS = new Set(["invalid_code", "code_expired", "no_challenge", "code_locked"]);

/**
 * Forgot password (designs: identify → enter code → set new password).
 * The step is in the URL (`?step=code`) so the phone's back button steps back
 * through the flow; the phone and code stay in memory only, so a refresh on a
 * later step safely lands on the first. On success the buyer is signed in and
 * moved to /password-updated.
 */
export function ResetFlow({
  next,
  initialPhone,
  stats,
  refundSlaDays,
  supportHref,
  codeTtlMinutes,
  passwordPolicy,
  emailEnabled,
}: {
  next: string;
  initialPhone: string;
  passwordPolicy: PasswordPolicy;
  /** Email codes are live on the backend (features.email_code). */
  emailEnabled: boolean;
  stats: PublicStats | null;
  refundSlaDays: number;
  supportHref: string | null;
  codeTtlMinutes: number;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [phone, setPhone] = useState(() => (initialPhone ? formatAsYouType(initialPhone.replace(/^\+233/, "0")) : ""));
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<ActionError | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = useState<Date | null>(null);
  const [resend, setResend] = useState({ seconds: 0, nonce: 0 });
  const [options, setOptions] = useState<{ for: string; sms: string | null; email: string | null } | null>(null);
  const [channel, setChannel] = useState<ResetChannel>("sms");
  const [sentVia, setSentVia] = useState<{ channel: ResetChannel; label: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [resending, startResend] = useTransition();
  const withChallenge = useChallenge();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const otpRef = useRef<HTMLInputElement>(null);

  const step: ResetStep = resolveResetStep(params.get("step"), { phone: Boolean(sentTo), code: code.length === 6 });
  const requested = params.get("step");

  // A refresh on ?step=code lands here with no number in memory - tidy the URL back to step one.
  useEffect(() => {
    if (requested && requested !== step && step === "identify") {
      const q = new URLSearchParams(params.toString());
      q.delete("step");
      window.history.replaceState(null, "", `?${q.toString()}`);
    }
  }, [requested, step, params]);

  // Each step change is announced by moving focus to its heading.
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current !== step) headingRef.current?.focus();
    lastStep.current = step;
  }, [step]);

  // Where can the code go? Looked up once per valid number (debounced), only when email codes are live.
  const e164Typed = toE164(phone);
  useEffect(() => {
    if (!emailEnabled || !e164Typed || options?.for === e164Typed) return;
    const timer = window.setTimeout(async () => {
      const res = await getResetOptions(e164Typed);
      setOptions(res.ok ? { for: e164Typed, ...res.data } : { for: e164Typed, sms: null, email: null });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [emailEnabled, e164Typed, options?.for]);
  const emailOption = options && options.for === e164Typed ? options.email : null;
  const effectiveChannel: ResetChannel = channel === "email" && emailOption ? "email" : "sms";

  function goTo(target: ResetStep) {
    const q = new URLSearchParams(params.toString());
    if (target === "identify") q.delete("step");
    else q.set("step", target);
    window.history.pushState(null, "", `?${q.toString()}`);
  }

  /* ───── Step 1: send the code ───── */

  function sendCode(event?: FormEvent, via?: ResetChannel) {
    event?.preventDefault();
    setError(null);
    const e164 = toE164(phone);
    if (!e164) {
      setPhoneError("Enter a valid Ghana mobile number.");
      return;
    }
    const again = step === "code";
    const use: ResetChannel = via ?? (again ? (sentVia?.channel ?? "sms") : effectiveChannel);
    (again ? startResend : startTransition)(async () => {
      const res = await withChallenge((token) => requestCustomerReset(e164, use, token));
      if (!res.ok) {
        if (res.error.code === "unsupported_country") {
          setPhoneError(res.error.detail);
          return;
        }
        if (res.error.code === "otp_cooldown") {
          setResend((r) => ({ seconds: res.error.resendAvailableIn ?? 60, nonce: r.nonce + 1 }));
          if (!again) {
            setSentTo(e164);
            setSentVia({ channel: use, label: use === "email" ? (emailOption ?? "your email") : formatPhoneIntl(e164) });
            goTo("code");
          }
          return;
        }
        setError(res.error);
        return;
      }
      setSentTo(e164);
      setSentVia({ channel: use, label: use === "email" ? (res.data.maskedEmail ?? emailOption ?? "your email") : formatPhoneIntl(e164) });
      setCode("");
      setResetToken(null);
      setLockedUntil(null);
      setResend((r) => ({ seconds: res.data.resendAvailableIn, nonce: r.nonce + 1 }));
      if (!again) goTo("code");
      else otpRef.current?.focus();
    });
  }

  /* ───── Step 2: check the code ───── */

  function checkCode(value: string) {
    if (!sentTo || value.length < 6 || pending) return;
    setError(null);
    startTransition(async () => {
      const res = await verifyCustomerResetCode(sentTo, value);
      if (res.ok) {
        setResetToken(res.data.resetToken);
        goTo("password");
        return;
      }
      applyCodeError(res.error);
    });
  }

  function applyCodeError(err: ActionError) {
    if (err.code === "code_locked") {
      setLockedUntil(lockDeadline(err, new Date()) ?? new Date(Date.now() + 15 * 60_000));
      setCode("");
      return;
    }
    setError(err);
    if (err.code !== "invalid_code") setCode("");
  }

  useWebOtp(step === "code" && !pending && !lockedUntil, (value) => {
    setCode(value);
    checkCode(value);
  });

  /* ───── Step 3: new password ───── */

  const assessment = assessPassword(password, passwordPolicy);
  const mismatch = confirm.length > 0 && confirm !== password;

  function save(event: FormEvent) {
    event.preventDefault();
    if (!sentTo || !assessment.meetsMinimum || confirm !== password) return;
    setError(null);
    startTransition(async () => {
      const res = await confirmCustomerReset({ phone: sentTo, code, resetToken, newPassword: password });
      if (res.ok) {
        try {
          window.sessionStorage.setItem(REVOKED_KEY, JSON.stringify(res.data.revokedSessions));
        } catch {
          // storage unavailable - the page falls back to a count
        }
        const q = new URLSearchParams({ revoked: String(res.data.sessionsRevoked), at: new Date().toISOString() });
        if (next !== "/") q.set("next", next);
        router.replace(`/password-updated?${q.toString()}`);
        return;
      }
      if (CODE_ERRORS.has(res.error.code)) {
        // Only possible while the separate code check isn't live (gap C1): the code failed at the last step.
        applyCodeError(res.error);
        window.history.back();
        return;
      }
      setError(res.error);
    });
  }

  /* ───── Frame ───── */

  const bar =
    step === "identify"
      ? { title: "Forgot password", backHref: "/login/password" }
      : { title: step === "password" ? "Set new password" : "Forgot password", onBack: () => window.history.back() };

  const intl = sentTo ? formatPhoneIntl(sentTo) : "";
  const codePhase = lockedUntil ? "locked" : codePhaseFor(error);

  let body;
  if (step === "identify") {
    body = (
      <form className="flex flex-col gap-4" onSubmit={sendCode} noValidate>
        <AuthHeading ref={headingRef} title="Reset your password" subtitle="We’ll send a 6-digit code to confirm it’s you." />
        <AuthFormError error={error} />
        <Field label="Your phone number" error={phoneError ?? undefined}>
          {(f) => (
            <PhoneInput
              {...f}
              value={phone}
              onValueChange={(v) => {
                setPhone(v);
                setPhoneError(null);
              }}
              invalid={Boolean(phoneError)}
              autoComplete="username"
              autoFocus
            />
          )}
        </Field>
        <SmsConsentNote />
        {emailOption && e164Typed ? (
          <div role="radiogroup" aria-label="Send the code by" className="grid grid-cols-2 gap-2.5">
            {([
              { value: "sms" as const, title: "By SMS", detail: options?.sms ?? formatPhoneIntl(e164Typed) },
              { value: "email" as const, title: "By email", detail: emailOption },
            ]).map((o) => {
              const on = effectiveChannel === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setChannel(o.value)}
                  className={cn(
                    "flex min-w-0 flex-col items-center gap-0.5 rounded-card border px-3 py-3 text-center transition-colors",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                    on ? "border-2 border-accent bg-accent/5" : "border-border bg-surface hover:bg-table-head",
                  )}
                >
                  <span className={cn("font-semibold text-body-lg", on ? "text-accent" : "text-ink")}>{o.title}</span>
                  <span className="max-w-full truncate font-mono text-caption text-secondary-text">{o.detail}</span>
                </button>
              );
            })}
          </div>
        ) : null}
        <Button type="submit" size="mobile" block loading={pending} className="lg:h-11">
          Send code
        </Button>
        <p className="text-center text-body text-secondary-text">Your orders and held funds are unaffected by a password reset.</p>
        <Link href="/login/password" className="self-center font-semibold text-accent text-body-lg hover:underline">
          Back to sign in
        </Link>
      </form>
    );
  } else if (step === "code" && codePhase === "locked" && lockedUntil) {
    body = (
      <LockedPanel until={lockedUntil} phone={intl} context="reset" changeHref="/forgot-password" supportHref={supportHref} onUnlocked={() => sendCode()} resending={resending} />
    );
  } else if (step === "code") {
    const heading =
      codePhase === "wrong"
        ? { title: "That code didn’t work", subtitle: <>Wrong code. {attemptsSentence(error?.attemptsRemaining, "password reset")}</>, tone: "danger" as const }
        : codePhase === "expired"
          ? { title: "That code has expired", subtitle: <>Codes last {codeTtlMinutes} minutes. We’ll send a new one to {intl}.</>, tone: "muted" as const }
          : {
              title: "Enter the code",
              subtitle: (
                <>
                  Sent to <span className="break-all text-ink">{sentVia?.label ?? intl}</span>. The code expires in {codeTtlMinutes} minutes.{" "}
                  <button type="button" onClick={() => window.history.back()} className="whitespace-nowrap font-semibold text-accent hover:underline">
                    Change number
                  </button>
                </>
              ),
              tone: "muted" as const,
            };
    body = (
      <div className="flex flex-col gap-5">
        <AuthHeading ref={headingRef} title={heading.title} subtitle={heading.subtitle} subtitleTone={heading.tone} />
        {codePhase === "error" ? <AuthFormError error={error} /> : null}
        <div className="flex flex-col items-center gap-3">
          <OtpInput
            ref={otpRef}
            value={code}
            onValueChange={(v) => {
              setCode(v);
              if (codePhase === "wrong" || codePhase === "error") setError(null);
            }}
            onComplete={checkCode}
            invalid={codePhase === "wrong"}
            disabled={pending || codePhase === "expired"}
            autoFocus
          />
          {codePhase !== "expired" ? (
            <ResendRow>
              <ResendButton key={resend.nonce} availableIn={resend.seconds} onResend={() => sendCode()} pending={resending} />
            </ResendRow>
          ) : null}
        </div>
        {codePhase === "wrong" ? (
          <Button size="mobile" block className="lg:h-11" onClick={() => { setError(null); setCode(""); otpRef.current?.focus(); }}>
            Try again
          </Button>
        ) : codePhase === "expired" ? (
          <Button size="mobile" block loading={resending} className="lg:h-11" onClick={() => sendCode()}>
            Send a new code
          </Button>
        ) : (
          <Button size="mobile" block loading={pending} disabled={code.length < 6} className="lg:h-11" onClick={() => checkCode(code)}>
            Continue
          </Button>
        )}
        {sentVia?.channel === "sms" && emailOption && codePhase !== "expired" ? (
          <button type="button" onClick={() => sendCode(undefined, "email")} disabled={resending} className="self-center font-semibold text-accent text-body-lg hover:underline disabled:opacity-50">
            Send to my email instead
          </button>
        ) : null}
        {(codePhase === "wrong" || codePhase === "expired") && supportHref ? (
          <a href={supportHref} target="_blank" rel="noopener noreferrer" className="self-center font-semibold text-accent text-body-lg hover:underline">
            Get help signing in
          </a>
        ) : null}
      </div>
    );
  } else {
    const pwError = fieldError(error, "new_password");
    body = (
      <form className="flex flex-col gap-4" onSubmit={save} noValidate>
        {/* For password managers: which account this new password belongs to. */}
        <input type="text" name="username" autoComplete="username" value={toE164(phone) ?? phone} readOnly hidden />
        <AuthHeading ref={headingRef} title="Choose a new password" subtitle="You’ll be signed out on other devices." />
        {error && !pwError ? <AuthFormError error={error} /> : null}
        <Field label="New password" error={pwError}>
          {(f) => (
            <PasswordInput
              {...f}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              invalid={Boolean(pwError)}
              showStrength
              showRules
              policy={passwordPolicy}
              autoComplete="new-password"
              autoFocus
            />
          )}
        </Field>
        <Field label="Confirm password" error={mismatch ? "Passwords don’t match yet." : undefined}>
          {(f) => (
            <PasswordInput {...f} value={confirm} onChange={(e) => setConfirm(e.target.value)} invalid={mismatch} autoComplete="new-password" />
          )}
        </Field>
        <Button type="submit" size="mobile" block loading={pending} disabled={!assessment.meetsMinimum || confirm !== password} className="mt-1 lg:h-11">
          Save new password
        </Button>
      </form>
    );
  }

  return (
    <AuthShell hero={heroCopy("reset", refundSlaDays)} stats={stats} mobileBar={bar}>
      {body}
    </AuthShell>
  );
}
