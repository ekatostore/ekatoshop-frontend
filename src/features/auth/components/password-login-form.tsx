"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";

import { Button, Checkbox, Field, Input, PasswordInput, PhoneInput } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatAsYouType, toE164 } from "@/lib/format/phone";

import { customerPasswordLogin, requestCustomerOtp, requestEmailOtp } from "../actions";
import { useChallenge } from "../turnstile";
import { isEmail } from "../flow";
import { fieldError, type ActionError } from "../types";
import { AuthFormError } from "./auth-form-error";
import { SmsConsentNote } from "./sms-consent";

type Tab = "phone" | "email";

function withNext(path: string, params: Record<string, string>, next: string): string {
  const q = new URLSearchParams(params);
  if (next !== "/") q.set("next", next);
  const qs = q.toString();
  return qs ? `${path}?${qs}` : path;
}

/**
 * Sign in with a password (designs: sign-in mobile + desktop). Phone or
 * email tab; a wrong password is reported under the field with the attempts
 * left; a lock gets a banner and the code route stays open. The secondary
 * button signs in by code instead - SMS on the Phone tab, email on the Email
 * tab (verified addresses only; hidden while the backend has email codes off).
 * A lock after 5 wrong passwords never blocks code sign-in, and we say so.
 */
export function PasswordLoginForm({ next, initialPhone = "", emailCodeEnabled = false }: { next: string; initialPhone?: string; emailCodeEnabled?: boolean }) {
  const router = useRouter();
  const tabsId = useId();
  const [tab, setTab] = useState<Tab>("phone");
  const [phone, setPhone] = useState(() => (initialPhone ? formatAsYouType(initialPhone.replace(/^\+233/, "0")) : ""));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [idError, setIdError] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);
  const [formError, setFormError] = useState<ActionError | null>(null);
  const [pending, startTransition] = useTransition();
  const [sendingCode, startCode] = useTransition();
  const withChallenge = useChallenge();

  const e164 = toE164(phone);

  function identifier(): string | null {
    if (tab === "phone") {
      if (!e164) {
        setIdError("Enter a valid Ghana mobile number.");
        return null;
      }
      return e164;
    }
    if (!isEmail(email)) {
      setIdError("Enter the email you signed up with.");
      return null;
    }
    return email.trim();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setPwError(null);
    const id = identifier();
    if (!id) return;
    if (!password) {
      setPwError("Enter your password.");
      return;
    }
    startTransition(async () => {
      const res = await customerPasswordLogin(id, password, remember);
      if (res.ok) {
        router.replace(next);
        return;
      }
      if (res.error.code === "invalid_credentials") {
        const n = res.error.attemptsRemaining;
        const who = tab === "phone" ? "this number" : "this email";
        setPwError(`That password doesn’t match ${who}.${typeof n === "number" ? ` ${n} attempt${n === 1 ? "" : "s"} left.` : ""}`);
        return;
      }
      setPwError(fieldError(res.error, "password") ?? null);
      setIdError(fieldError(res.error, "identifier") ?? null);
      setFormError(res.error);
    });
  }

  function sendCode() {
    setFormError(null);
    if (tab === "email") {
      if (!isEmail(email)) {
        setIdError("Enter your email first - we’ll send the code there.");
        return;
      }
      const address = email.trim();
      startCode(async () => {
        const res = await withChallenge((token) => requestEmailOtp(address, token));
        if (!res.ok && res.error.code !== "otp_cooldown") {
          setFormError(res.error);
          return;
        }
        const resend = res.ok ? res.data.resendAvailableIn : (res.error.resendAvailableIn ?? 60);
        router.push(withNext("/verify", { email: address, mode: "login", resend: String(resend) }, next));
      });
      return;
    }
    if (!e164) {
      setIdError("Enter your number first - we’ll text the code there.");
      return;
    }
    startCode(async () => {
      const res = await withChallenge((token) => requestCustomerOtp(e164, token));
      if (!res.ok && res.error.code === "unsupported_country") {
        setIdError(res.error.detail);
        return;
      }
      if (!res.ok && res.error.code !== "otp_cooldown") {
        setFormError(res.error);
        return;
      }
      const resend = res.ok ? res.data.resendAvailableIn : (res.error.resendAvailableIn ?? 60);
      router.push(withNext("/verify", { phone: e164, mode: "login", resend: String(resend) }, next));
    });
  }

  const tabClass = (active: boolean) =>
    cn(
      "-mb-px border-b-2 px-0.5 pb-2 font-semibold text-body-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
      active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink",
    );

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <div role="tablist" aria-label="Sign in with" className="flex gap-5 border-border-hairline border-b">
        {(["phone", "email"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`${tabsId}-${t}`}
            aria-selected={tab === t}
            aria-controls={`${tabsId}-panel`}
            onClick={() => {
              setTab(t);
              setIdError(null);
              setPwError(null);
            }}
            className={tabClass(tab === t)}
          >
            {t === "phone" ? "Phone" : "Email"}
          </button>
        ))}
      </div>

      <div id={`${tabsId}-panel`} role="tabpanel" aria-labelledby={`${tabsId}-${tab}`} className="flex flex-col gap-4">
        <AuthFormError error={formError} />
        {formError?.code === "account_locked" ? (
          <p className="-mt-2 text-body text-secondary-text">
            Signing in with a one-time code still works - use the button below.
          </p>
        ) : null}

        {tab === "phone" ? (
          <>
            <Field label="Phone number" error={idError ?? undefined}>
              {(f) => (
                <PhoneInput
                  {...f}
                  value={phone}
                  onValueChange={(v) => {
                    setPhone(v);
                    setIdError(null);
                  }}
                  invalid={Boolean(idError)}
                  autoComplete="username"
                />
              )}
            </Field>
            <SmsConsentNote />
          </>
        ) : (
          <Field label="Email" error={idError ?? undefined}>
            {(f) => (
              <Input
                {...f}
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setIdError(null);
                }}
                invalid={Boolean(idError)}
                placeholder="ama.kyei@gmail.com"
              />
            )}
          </Field>
        )}

        <Field label="Password" error={pwError ?? undefined}>
          {(f) => (
            <PasswordInput
              {...f}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setPwError(null);
              }}
              invalid={Boolean(pwError)}
              autoComplete="current-password"
            />
          )}
        </Field>

        <div className="flex items-center justify-between gap-3">
          <Checkbox size="compact" checked={remember} onChange={(e) => setRemember(e.target.checked)}>
            Keep me signed in
          </Checkbox>
          <Link
            href={withNext("/forgot-password", tab === "phone" && e164 ? { phone: e164 } : {}, next)}
            className="font-semibold text-accent text-body hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <div className="mt-1 flex flex-col gap-2.5">
          <Button type="submit" size="mobile" block loading={pending} className="lg:h-11">
            Sign in
          </Button>
          {tab === "phone" ? (
            <Button type="button" intent="ghost" size="mobile" block loading={sendingCode} onClick={sendCode} className="lg:h-11">
              Send me a code instead
            </Button>
          ) : emailCodeEnabled ? (
            <Button type="button" intent="ghost" size="mobile" block loading={sendingCode} onClick={sendCode} className="lg:h-11">
              Email me a one-time code
            </Button>
          ) : null}
        </div>
      </div>
    </form>
  );
}
