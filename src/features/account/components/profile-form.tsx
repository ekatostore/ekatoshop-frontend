"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Select } from "@/components/ui";
import { nationalPhone } from "@/features/shop/campaign-math";
import { Sheet } from "@/features/shop/components/sheet";
import { toE164 } from "@/lib/format/phone";
import { cn } from "@/lib/cn";

import { useChallenge } from "@/features/auth/turnstile";

import { AvatarEditor } from "@/features/uploads/avatar-editor";

import { saveAvatar, signAvatarUpload, startPhoneChange, updateProfile, verifyPhoneChange } from "../account-actions";

const input = "h-12 w-full rounded-btn border border-border bg-surface px-3.5 text-input-mobile text-ink outline-none transition-shadow focus:border-accent focus:ring-2 focus:ring-accent/15 lg:h-11 lg:text-body";

/** Profile (design: account desktop). Phone is the sign-in identity - shown, not edited here. */
export function ProfileForm({ me, languages }: { me: { full_name: string; phone: string; phone_verified: boolean; email: string; email_verified?: boolean; language: string; avatar_url?: string | null }; languages: { code: string; name: string }[] }) {
  const router = useRouter();
  const [name, setName] = useState(me.full_name);
  const [email, setEmail] = useState(me.email ?? "");
  // The profile stores a code ("en"); an older name ("English") is mapped to its code.
  const initialLanguage = languages.find((l) => l.code === me.language || l.name === me.language)?.code ?? languages[0]?.code ?? "en";
  const [language, setLanguage] = useState(initialLanguage);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const dirty = name !== me.full_name || email !== (me.email ?? "") || language !== initialLanguage;
  const emailChanged = email.trim() !== (me.email ?? "");

  function save() {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = "Enter your full name.";
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = "Enter a valid email, or leave it empty.";
    setErrors(e);
    if (Object.keys(e).length) return;
    start(async () => {
      const r = await updateProfile({ full_name: name.trim(), email: email.trim(), language });
      if (!r.ok) {
        setErrors({ name: r.error.fieldErrors?.full_name?.[0] ?? "", email: r.error.fieldErrors?.email?.[0] ?? "" });
        setMsg({ ok: false, text: r.error.detail });
        return;
      }
      setMsg({ ok: true, text: emailChanged && email.trim() ? "Saved. We’ve sent a link to confirm your new email." : "Saved." });
      router.refresh();
    });
  }

  return (
    <section className="eka-rise rounded-card border border-border-card bg-surface p-4 lg:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="font-bold text-heading text-ink">Profile</h1>
        <button type="button" onClick={save} disabled={pending || !dirty} className="hidden h-11 rounded-btn bg-primary px-5 font-bold text-body text-primary-foreground transition-opacity disabled:opacity-50 lg:block">
          {pending ? "Saving…" : "Save changes"}
        </button>
      </div>
      <div className="mb-5">
        <AvatarEditor
          name={me.full_name}
          url={me.avatar_url}
          sign={signAvatarUpload}
          save={async (url) => {
            const r = await saveAvatar(url);
            return r.ok ? null : (r.error.fieldErrors?.avatar_url?.[0] ?? r.error.detail);
          }}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-caption text-secondary-text">Full name</span>
          <input className={input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={Boolean(errors.name)} />
          {errors.name ? <span className="text-caption text-danger">{errors.name}</span> : null}
        </label>
        <div className="flex flex-col gap-1.5">
          <span className="font-medium text-caption text-secondary-text">Phone (MoMo + SMS alerts)</span>
          <div className={cn(input, "flex items-center justify-between bg-background-modal font-mono")}>
            <span>{nationalPhone(me.phone)}</span>
            <span className="flex items-center gap-3 font-sans">
              {me.phone_verified ? <span className="font-semibold text-caption text-signal-good">verified</span> : null}
              <ChangePhone current={me.phone} />
            </span>
          </div>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-caption text-secondary-text">Email</span>
          <input className={input} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(errors.email)} placeholder="Optional - for receipts" />
          {errors.email ? <span className="text-caption text-danger">{errors.email}</span> : me.email && me.email_verified === false && !emailChanged ? <span className="text-caption text-callout-warn-fg">Not confirmed yet - check your inbox for the link.</span> : null}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-caption text-secondary-text">Language</span>
          <Select className="h-12 lg:h-12 lg:text-body-lg" value={language} onChange={(e) => setLanguage(e.target.value)}>
            {languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </Select>
          <span className="text-caption text-muted">Texts, WhatsApp messages and emails come in this language where we have it. The app itself is in English for now.</span>
        </label>
      </div>
      {msg ? <p role="status" className={cn("mt-3 text-body", msg.ok ? "text-signal-good" : "text-danger")}>{msg.text}</p> : null}
      <button type="button" onClick={save} disabled={pending || !dirty} className="mt-4 h-12 w-full rounded-btn bg-primary font-bold text-body-lg text-primary-foreground disabled:opacity-50 lg:hidden">
        {pending ? "Saving…" : "Save changes"}
      </button>
    </section>
  );
}

/** Change phone (A6): a code to the new number, then switch. Other devices are signed out. */
function ChangePhone({ current }: { current: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const withChallenge = useChallenge();
  const close = () => {
    setOpen(false);
    setSent(false);
    setCode("");
    setError(null);
    if (done) router.refresh();
  };

  function send() {
    setError(null);
    const e164 = toE164(phone);
    if (!e164) return setError("Enter a valid Ghana number.");
    if (e164 === current) return setError("That’s already your number.");
    start(async () => {
      const r = await withChallenge((token) => startPhoneChange(e164, token));
      if (!r.ok) return setError(r.error.code === "phone_exists" ? "That number already has an Ekatostore account." : r.error.detail);
      setSent(true);
    });
  }

  function verify() {
    setError(null);
    start(async () => {
      const r = await verifyPhoneChange(code);
      if (!r.ok) return setError(r.error.code === "phone_exists" ? "That number already has an Ekatostore account." : r.error.detail);
      setDone(true);
    });
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="font-semibold text-accent text-caption hover:underline">Change</button>
      <Sheet
        open={open}
        onClose={close}
        title={done ? "Number changed" : sent ? "Enter the code" : "Change your phone number"}
        subtitle={done ? "Use your new number to sign in. We signed out your other devices." : sent ? `We sent a code to ${nationalPhone(toE164(phone) ?? phone)}.` : "It’s how you sign in and where MoMo prompts and SMS updates go. We’ll sign out your other devices once it’s changed."}
        footer={
          done ? (
            <button type="button" onClick={close} className="h-12 w-full rounded-btn bg-primary font-bold text-body-lg text-primary-foreground">Done</button>
          ) : (
            <button type="button" disabled={pending || (sent ? code.length < 4 : !phone)} onClick={sent ? verify : send} className="h-12 w-full rounded-btn bg-primary font-bold text-body-lg text-primary-foreground disabled:opacity-50">
              {pending ? "Please wait…" : sent ? "Confirm new number" : "Send code"}
            </button>
          )
        }
      >
        {done ? null : (
          <div className="flex flex-col gap-2 pb-3">
            {sent ? (
              <input autoFocus inputMode="numeric" autoComplete="one-time-code" aria-label="Code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))} className={cn(input, "text-center font-mono text-heading tracking-[0.3em]")} />
            ) : (
              <input autoFocus inputMode="tel" autoComplete="tel-national" aria-label="New phone number" placeholder="024 000 0000" value={phone} onChange={(e) => setPhone(e.target.value)} className={cn(input, "font-mono")} />
            )}
            {sent ? <button type="button" onClick={() => { setSent(false); setCode(""); }} className="self-start font-semibold text-accent text-caption">Use a different number</button> : null}
            {error ? <p role="alert" className="text-body text-danger">{error}</p> : null}
          </div>
        )}
      </Sheet>
    </>
  );
}
