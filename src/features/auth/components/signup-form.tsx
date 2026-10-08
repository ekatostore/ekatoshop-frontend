"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";

import { Button, Callout, Checkbox, Field, Input, PasswordInput, PhoneInput } from "@/components/ui";
import { trackEvent } from "@/lib/analytics";
import { assessPassword, type PasswordPolicy } from "@/lib/auth/password";
import { formatAsYouType, toE164 } from "@/lib/format/phone";
import { regionOfTyped, useCodeCountries } from "@/lib/sms-countries";

import { customerSignup } from "../actions";
import { useChallenge } from "../turnstile";
import { isEmail } from "../flow";
import { loadSignupDraft, saveSignupDraft } from "../signup-draft";
import { fieldError, type ActionError } from "../types";
import { revealField, TERMS_REQUIRED } from "../form-errors";
import { AuthFormError } from "./auth-form-error";
import { SmsConsentNote } from "./sms-consent";

type Errors = Partial<Record<"full_name" | "phone" | "email" | "password" | "terms", string>>;

const nationalFrom = (e164: string) => formatAsYouType(e164.replace(/^\+233/, "0"));

/**
 * Create account (designs: mobile + desktop). Errors show on submit, next to
 * each field - the button is never silently disabled. The terms tick is
 * required and, with the WhatsApp opt-in, is sent for the record (gap C4).
 * What was typed survives "Change number" on the code screen (signup draft).
 */
export function SignupForm({
  initialPhone,
  initialReferral = "",
  next,
  termsUrl,
  passwordPolicy,
}: {
  passwordPolicy: PasswordPolicy;
  initialPhone: string;
  initialReferral?: string;
  next: string;
  termsUrl: string | null;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState(() => (initialPhone ? nationalFrom(initialPhone) : ""));
  const [email, setEmail] = useState("");
  // Countries we can't text (Ops -> Notifications): their code is emailed, so email is required.
  const { email: emailCountries } = useCodeCountries();
  const emailNeeded = emailCountries.includes(regionOfTyped(phone));
  const ghanaNumber = regionOfTyped(phone) === "GH";   // MoMo (and MoMo refunds) is Ghana-only
  const [password, setPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);
  const [referral, setReferral] = useState(initialReferral);
  const [showReferral, setShowReferral] = useState(Boolean(initialReferral));
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<ActionError | null>(null);
  const [pending, startTransition] = useTransition();
  const withChallenge = useChallenge();

  // Restore a draft from an earlier attempt in this tab (never the password).
  useEffect(() => {
    const draft = loadSignupDraft();
    if (!draft) return;
    if (draft.full_name) setName(draft.full_name);
    if (draft.email) setEmail(draft.email);
    if (draft.whatsapp) setWhatsapp(true);
    if (!initialPhone && draft.phone) setPhone(nationalFrom(draft.phone));
  }, [initialPhone]);

  function validate(): Errors {
    const e: Errors = {};
    if (!name.trim()) e.full_name = "Tell us your name.";
    if (!toE164(phone)) e.phone = "Enter a valid Ghana mobile number.";
    if (email.trim() && !isEmail(email)) e.email = "That email doesn’t look right - or leave it blank.";
    if (!assessPassword(password, passwordPolicy).meetsMinimum) e.password = policyHint(passwordPolicy);
    if (!terms) e.terms = TERMS_REQUIRED;
    return e;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      const first = Object.keys(found)[0];
      revealField(() => document.querySelector<HTMLElement>(`[data-field="${first}"] input`));
      return;
    }
    const e164 = toE164(phone) as string;
    saveSignupDraft({ full_name: name.trim(), phone: e164, email: email.trim(), whatsapp });
    startTransition(async () => {
      const input = {
        full_name: name.trim(),
        phone: e164,
        password,
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(referral.trim() ? { referral_code: referral.trim() } : {}),
        accepted_terms: true,
        marketing_whatsapp_opt_in: whatsapp,
      };
      // The form keeps its values while the security check (if any) runs.
      if (emailNeeded && !email.trim()) {
        setErrors({ email: "Enter your email - we’ll send your code there." });
        revealField(() => document.querySelector<HTMLElement>(`[data-field="email"] input`));
        return;
      }
      const res = await withChallenge((token) => customerSignup(input, token));
      if (!res.ok) {
        if (res.error.code === "email_exists") {
          setErrors({ email: "That email is on another account. Sign in, or use a different email." });
          revealField(() => document.querySelector<HTMLElement>(`[data-field="email"] input`));
          return;
        }
        if (res.error.code === "email_required") {
          setErrors({ email: res.error.detail });
          revealField(() => document.querySelector<HTMLElement>(`[data-field="email"] input`));
          return;
        }
        if (res.error.code === "unsupported_country") {
          setErrors({ phone: res.error.detail });
          return;
        }
        setFormError(res.error);
        setErrors({
          full_name: fieldError(res.error, "full_name"),
          phone: fieldError(res.error, "phone"),
          email: fieldError(res.error, "email"),
          password: fieldError(res.error, "password"),
        });
        return;
      }
      const query = new URLSearchParams({ phone: e164, mode: "signup", resend: String(res.data.resendAvailableIn) });
      if (next !== "/") query.set("next", next);
      if (res.data.codeChannel === "email" && res.data.sentTo) query.set("sent_to", res.data.sentTo);
      trackEvent("Sign up started");   // account created, phone code sent (never the phone itself)
      router.push(`/verify?${query}`);
    });
  }

  const clear = (key: keyof Errors) => setErrors((e) => ({ ...e, [key]: undefined }));
  const alreadyExists = formError?.code === "phone_exists";
  const signInHref = `/login/password?${new URLSearchParams({ ...(toE164(phone) ? { phone: toE164(phone) as string } : {}), ...(next !== "/" ? { next } : {}) })}`;
  const policyLink = (
    <Link href="/refund-policy" target="_blank" className="font-semibold text-accent hover:underline">
      refund policy
    </Link>
  );

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      {alreadyExists ? (
        <Callout tone="info" title="You already have an account">
          That number is already registered.{" "}
          <Link href={signInHref} className="font-semibold text-accent hover:underline">
            Sign in instead
          </Link>
          .
        </Callout>
      ) : formError?.code !== "validation_error" ? (
        <AuthFormError error={formError} />
      ) : null}

      <div data-field="full_name">
        <Field label="Full name" error={errors.full_name}>
          {(f) => (
            <Input {...f} value={name} onChange={(e) => { setName(e.target.value); clear("full_name"); }} invalid={Boolean(errors.full_name)} autoComplete="name" autoCapitalize="words" placeholder="Ama Kyei" />
          )}
        </Field>
      </div>

      <div data-field="phone">
        <Field
          label={ghanaNumber ? "Mobile Money number" : "Phone number"}
          hint={ghanaNumber ? "We verify it with a code. Refunds are paid back to this number." : "We verify it with a code."}
          error={errors.phone}>
          {(f) => (
            <PhoneInput {...f} value={phone} onValueChange={(v) => { setPhone(v); clear("phone"); }} invalid={Boolean(errors.phone)} />
          )}
        </Field>
        <SmsConsentNote />
      </div>

      <div data-field="email">
        <Field
          label={emailNeeded ? "Email (we’ll send your code here)" : "Email (optional - for receipts)"}
          hint={emailNeeded ? "We can’t text numbers in this country yet, so your code comes by email." : undefined}
          error={errors.email}
        >
          {(f) => (
            <Input {...f} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => { setEmail(e.target.value); clear("email"); }} invalid={Boolean(errors.email)} placeholder="ama.kyei@gmail.com" />
          )}
        </Field>
      </div>

      <div data-field="password">
        <Field label="Create password" error={errors.password}>
          {(f) => (
            <PasswordInput
              {...f}
             
              value={password}
              onChange={(e) => { setPassword(e.target.value); clear("password"); }}
              invalid={Boolean(errors.password)}
              showStrength
              showRules={password.length > 0 && !assessPassword(password, passwordPolicy).meetsMinimum}
              policy={passwordPolicy}
              autoComplete="new-password"
            />
          )}
        </Field>
      </div>

      {showReferral ? (
        <Field label="Referral code (optional)">
          {(f) => <Input {...f} value={referral} onChange={(e) => setReferral(e.target.value)} autoCapitalize="characters" placeholder="AMA-2K4P" />}
        </Field>
      ) : (
        <button type="button" onClick={() => setShowReferral(true)} className="-mt-1 self-start font-semibold text-accent text-body hover:underline">
          Have a referral code?
        </button>
      )}

      <div className="flex flex-col gap-2.5">
        <div data-field="terms" className="flex flex-col gap-1">
          <Checkbox size="compact" id="signup-terms" checked={terms} onChange={(e) => { setTerms(e.target.checked); clear("terms"); }} aria-invalid={errors.terms ? true : undefined} aria-describedby={errors.terms ? "signup-terms-error" : undefined}>
            I accept the{" "}
            {termsUrl ? (
              <a href={termsUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:underline">group-buy terms</a>
            ) : (
              "group-buy terms"
            )}
            , the {policyLink} and the{" "}
            <Link href="/privacy" target="_blank" className="font-semibold text-accent hover:underline">privacy policy</Link>
          </Checkbox>
          {errors.terms ? <p id="signup-terms-error" className="pl-6 text-caption text-danger">{errors.terms}</p> : null}
        </div>
        <Checkbox size="compact" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)}>
          Send me WhatsApp alerts about new group buys
        </Checkbox>
      </div>

      <Button type="submit" size="mobile" block loading={pending} className="mt-1 lg:h-11">
        Create account
      </Button>
    </form>
  );
}

/** "Use at least 8 characters, with a number and a capital letter." - from the live policy. */
function policyHint(p: PasswordPolicy): string {
  const extras = [p.requireNumber ? "a number" : null, p.requireCapital ? "a capital letter" : null].filter(Boolean);
  return `Use at least ${p.minLength} characters${extras.length ? `, with ${extras.join(" and ")}` : ""}.`;
}
