"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";

import { Button, Callout, Checkbox, Field, OtpInput, PhoneInput, ResendButton } from "@/components/ui";
import { toE164 } from "@/lib/format/phone";
import { regionOfTyped } from "@/lib/sms-countries";

import { googleComplete, googleSendPhoneCode, type GoogleAccountKind } from "../actions";
import { useChallenge } from "../turnstile";
import { attemptsSentence, codePhaseFor, formatPhoneIntl, GOOGLE_TICKET_KEY, lockDeadline, readGoogleTicket, type GoogleTicket } from "../flow";
import { fieldError, type ActionError } from "../types";
import { useWebOtp } from "../use-web-otp";
import { revealField, TERMS_REQUIRED } from "../form-errors";
import { AuthFormError } from "./auth-form-error";
import { AuthHeading, InfoCard } from "./auth-shell";
import { LockedPanel, ResendRow } from "./code-states";
import { SmsConsentNote } from "./sms-consent";

/** The ticket is spent or expired (15 minutes) - the buyer must press Google again. */
const TICKET_ERRORS = new Set(["google_ticket_invalid", "google_ticket_expired", "invalid_ticket", "ticket_expired"]);

/**
 * After Google, when the account isn't linked yet (designs: Confirm your number).
 * Three backend calls, same ticket and phone throughout:
 *   1. google/            (the button)              → needs_phone + ticket
 *   2. google/send-code/  (submit the number here)  → SMS sent; account "existing" | "new"
 *   3. google/complete/   (submit the code)         → signed in
 * "existing": Google is connected to that account. "new": an account is
 * created, so the terms tick is required (and sent), with the WhatsApp opt-in.
 */
export function GooglePhoneForm({ next, termsUrl }: { next: string; termsUrl: string | null }) {
  const router = useRouter();
  const [ticket, setTicket] = useState<GoogleTicket | null | "loading">("loading");
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState<{ e164: string; label: string; account: GoogleAccountKind | null } | null>(null);
  const [code, setCode] = useState("");
  const [terms, setTerms] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [error, setError] = useState<ActionError | null>(null);
  const [lockedUntil, setLockedUntil] = useState<Date | null>(null);
  const [resend, setResend] = useState({ seconds: 0, nonce: 0 });
  const [pending, startTransition] = useTransition();
  const [resending, startResend] = useTransition();
  const withChallenge = useChallenge();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const otpRef = useRef<HTMLInputElement>(null);
  const termsRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      setTicket(readGoogleTicket(window.sessionStorage.getItem(GOOGLE_TICKET_KEY), Date.now()));
    } catch {
      setTicket(null);
    }
  }, []);

  // Moving between the number and the code screens is announced via the heading.
  const onCodeStep = Boolean(sent);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [onCodeStep]);

  function restartIfTicketGone(err: ActionError): boolean {
    if (!TICKET_ERRORS.has(err.code) && !fieldError(err, "google_ticket")) return false;
    try {
      window.sessionStorage.removeItem(GOOGLE_TICKET_KEY);
    } catch {
      // ignore
    }
    setTicket(null);
    return true;
  }

  /* ───── Step 2: send the code ───── */

  function sendCode(event?: FormEvent) {
    event?.preventDefault();
    if (!ticket || ticket === "loading") return;
    const e164 = sent?.e164 ?? toE164(phone);
    if (!e164) {
      setPhoneError("Enter a valid Ghana mobile number.");
      return;
    }
    setError(null);
    const again = Boolean(sent);
    (again ? startResend : startTransition)(async () => {
      const res = await withChallenge((token) => googleSendPhoneCode(ticket.ticket, e164, token));
      if (!res.ok) {
        if (restartIfTicketGone(res.error)) return;
        const onPhone = res.error.code === "unsupported_country" ? res.error.detail : fieldError(res.error, "phone");
        if (onPhone && !again) {
          setPhoneError(onPhone);
          return;
        }
        if (res.error.code === "otp_cooldown" && res.error.resendAvailableIn) {
          // A code went out moments ago - go on to the code screen; account type unknown, so terms stay required.
          setSent((s) => s ?? { e164, label: formatPhoneIntl(e164), account: null });
          setResend((r) => ({ seconds: res.error.resendAvailableIn ?? 60, nonce: r.nonce + 1 }));
          return;
        }
        setError(res.error); // otp_limit (+ countdown), network, …
        return;
      }
      setSent({ e164, label: res.data.maskedPhone ?? formatPhoneIntl(e164), account: res.data.account });
      setCode("");
      setLockedUntil(null);
      setResend((r) => ({ seconds: res.data.resendAvailableIn, nonce: r.nonce + 1 }));
      if (again) otpRef.current?.focus();
    });
  }

  /* ───── Step 3: complete ───── */

  const needsTerms = sent?.account !== "existing";

  function complete(value: string) {
    if (!ticket || ticket === "loading" || !sent || value.length < 6 || pending) return;
    if (needsTerms && !terms) {
      setTermsError(TERMS_REQUIRED);
      revealField(() => termsRef.current);
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await googleComplete({ ticket: ticket.ticket, phone: sent.e164, code: value, acceptedTerms: needsTerms ? terms : false, marketingWhatsappOptIn: whatsapp });
      if (res.ok) {
        try {
          window.sessionStorage.removeItem(GOOGLE_TICKET_KEY);
        } catch {
          // ignore
        }
        router.replace(next);
        return;
      }
      const err = res.error;
      if (restartIfTicketGone(err)) return;
      if (err.code === "code_locked") {
        setLockedUntil(lockDeadline(err, new Date()) ?? new Date(Date.now() + 15 * 60_000));
        setCode("");
        return;
      }
      const termsMsg = fieldError(err, "accepted_terms");
      if (termsMsg) {
        // The backend treats this number as new - make the tick visible and required.
        setSent((s) => (s ? { ...s, account: "new" } : s));
        setTermsError(termsMsg);
        revealField(() => termsRef.current);
        return;
      }
      setError(err);
      if (err.code !== "invalid_code") setCode("");
    });
  }

  useWebOtp(Boolean(sent) && !pending && !lockedUntil, (value) => {
    setCode(value);
    complete(value);
  });

  /* ───── Render ───── */

  if (ticket === "loading") return <div className="h-40" aria-busy />;

  if (!ticket) {
    return (
      <div className="flex flex-col gap-5">
        <AuthHeading title="Let’s start that again" subtitle="Your Google sign-in timed out before the phone step (it lasts 15 minutes). Press Continue with Google again - it only takes a moment." />
        <Link href="/login" className="inline-flex h-btn-mobile items-center justify-center rounded-btn bg-primary font-semibold text-primary-foreground text-title hover:bg-primary/90 lg:h-11">
          Back to sign in
        </Link>
      </div>
    );
  }

  const who = ticket.email ? <span className="break-all text-ink">{ticket.email}</span> : "Google";

  if (!sent) {
    return (
      <form className="flex flex-col gap-4" onSubmit={sendCode} noValidate>
        <AuthHeading
          ref={headingRef}
          title={ticket.fullName ? `Almost there, ${ticket.fullName.split(" ")[0]}` : "Add your phone number"}
          subtitle={<>You’re signed in with {who}. Confirm your number to finish - it’s how you sign in and where Mobile Money refunds go.</>}
        />
        <AuthFormError error={error} />
        <Field label={regionOfTyped(phone) === "GH" ? "Mobile Money number" : "Phone number"} error={phoneError ?? undefined}>
          {(f) => (
            <PhoneInput
              {...f}
              value={phone}
              onValueChange={(v) => {
                setPhone(v);
                setPhoneError(null);
              }}
              invalid={Boolean(phoneError)}
              autoFocus
            />
          )}
        </Field>
        <SmsConsentNote />
        <Button type="submit" size="mobile" block loading={pending} className="lg:h-11">
          Send code
        </Button>
        <InfoCard title="Already have an account on this number?">
          Use that number - once you enter the code we’ll connect Google to it, and your orders and refunds stay where they are.
        </InfoCard>
      </form>
    );
  }

  if (lockedUntil) {
    return (
      <LockedPanel
        until={lockedUntil}
        phone={formatPhoneIntl(sent.e164)}
        context={sent.account === "existing" ? "login" : "signup"}
        changeHref="/login"
        supportHref={null}
        onUnlocked={() => sendCode()}
        resending={resending}
      />
    );
  }

  const phase = codePhaseFor(error);
  const conflict = error?.code === "google_conflict" || error?.code === "google_linked_elsewhere";
  const codeFieldMsg = fieldError(error, "code");
  const signInWithPhone = `/login/password?${new URLSearchParams({ phone: sent.e164, ...(next !== "/" ? { next } : {}) })}`;

  const heading =
    phase === "wrong"
      ? { title: "That code didn’t work", subtitle: <>Wrong code. {attemptsSentence(error?.attemptsRemaining, "verification")}</>, tone: "danger" as const }
      : phase === "expired"
        ? { title: "That code has expired", subtitle: <>We’ll send a new one to {sent.label}.</>, tone: "muted" as const }
        : {
            title: "Enter the code",
            subtitle: (
              <>
                Sent by SMS to <span className="whitespace-nowrap text-ink">{sent.label}</span>.{" "}
                <button
                  type="button"
                  onClick={() => {
                    setSent(null);
                    setError(null);
                    setCode("");
                    setTermsError(null);
                  }}
                  className="whitespace-nowrap font-semibold text-accent hover:underline"
                >
                  Change number
                </button>
              </>
            ),
            tone: "muted" as const,
          };

  return (
    <div className="flex flex-col gap-5">
      <AuthHeading ref={headingRef} title={heading.title} subtitle={heading.subtitle} subtitleTone={heading.tone} />

      {conflict ? (
        <Callout tone="error" title={error?.code === "google_conflict" ? "This number uses a different Google account" : "This Google account is linked to another number"}>
          {error?.detail}{" "}
          <Link href={signInWithPhone} className="font-semibold underline">
            Sign in with your phone instead
          </Link>
          .
        </Callout>
      ) : phase === "error" ? (
        codeFieldMsg ? (
          <p role="alert" className="text-body text-danger">{codeFieldMsg}</p>
        ) : (
          <AuthFormError error={error} />
        )
      ) : null}

      <div className="flex flex-col items-center gap-3">
        <OtpInput
          ref={otpRef}
          value={code}
          onValueChange={(v) => {
            setCode(v);
            if (phase === "wrong" || phase === "error") setError(null);
          }}
          onComplete={complete}
          invalid={phase === "wrong"}
          disabled={pending || phase === "expired"}
          autoFocus
        />
        {phase !== "expired" ? (
          <ResendRow>
            <ResendButton key={resend.nonce} availableIn={resend.seconds} onResend={() => sendCode()} pending={resending} />
          </ResendRow>
        ) : null}
      </div>

      {sent.account === "existing" ? (
        <InfoCard title="You already have an account">
          We’ll connect Google to your account on {sent.label} - your orders and refunds stay where they are.
        </InfoCard>
      ) : (
        <div className="flex flex-col gap-2.5 rounded-card border border-border-card bg-surface px-4 py-3.5">
          <p className="text-body text-secondary-text">
            {sent.account === "new" ? <>You’re creating a new Ekatostore account for {sent.label}.</> : <>If this number is new to Ekatostore, we’ll create your account.</>}
          </p>
          <div className="flex flex-col gap-1">
            <Checkbox
              ref={termsRef}
              size="compact"
              checked={terms}
              onChange={(e) => {
                setTerms(e.target.checked);
                setTermsError(null);
              }}
              aria-invalid={termsError ? true : undefined}
              aria-describedby={termsError ? "google-terms-error" : undefined}
            >
              I accept the{" "}
              {termsUrl ? (
                <a href={termsUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:underline">group-buy terms</a>
              ) : (
                "group-buy terms"
              )}
              , the{" "}
              <Link href="/refund-policy" target="_blank" className="font-semibold text-accent hover:underline">refund policy</Link> and the{" "}
              <Link href="/privacy" target="_blank" className="font-semibold text-accent hover:underline">privacy policy</Link>
            </Checkbox>
            {termsError ? <p id="google-terms-error" className="pl-6 text-caption text-danger">{termsError}</p> : null}
          </div>
          <Checkbox size="compact" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)}>
            Send me WhatsApp alerts about new group buys
          </Checkbox>
        </div>
      )}

      {phase === "wrong" ? (
        <Button size="mobile" block className="lg:h-11" onClick={() => { setError(null); setCode(""); otpRef.current?.focus(); }}>
          Try again
        </Button>
      ) : phase === "expired" ? (
        <Button size="mobile" block loading={resending} className="lg:h-11" onClick={() => sendCode()}>
          Send a new code
        </Button>
      ) : (
        <Button size="mobile" block loading={pending} disabled={code.length < 6} onClick={() => complete(code)} className="lg:h-11">
          {sent.account === "existing" ? "Verify and continue" : "Verify and create account"}
        </Button>
      )}
    </div>
  );
}
