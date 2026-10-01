"use client";

import { format, parseISO } from "date-fns";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, InfoNote, Input, MobileRow, MobileRows, Pill, RadioCards, Select } from "@/components/ui";
import { staffLogout } from "@/features/auth/staff-actions";
import { AvatarEditor } from "@/features/uploads/avatar-editor";
import { signUpload } from "@/features/uploads/sign";
import { rawJson } from "@/lib/api/raw";
import { formatNational } from "@/lib/format/phone";

import { anyGeolocated, placeOf } from "../location";
import type { AccountSource, StaffAccount, StaffSession } from "../types";
import { lastUsedLabel, sessionDevice } from "../ua";
import { AccountCard, AccountFrame } from "./account-frame";
import { GeoAttribution, PlaceLabel } from "./session-bits";

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "tw", label: "Twi" },
];
const TIMEZONES = [
  { value: "Africa/Accra", label: "GMT · Accra" },
  { value: "Europe/London", label: "UK time · London" },
  { value: "Asia/Shanghai", label: "China time · Guangzhou" },
];
const MIN_PASSWORD = 12;
const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";

async function send(path: string, method: string, body?: unknown): Promise<string | null> {
  try {
    await rawJson(path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
    return null;
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return msg.startsWith("404") || msg.startsWith("405") ? "This needs a backend endpoint that isn't live yet." : "That didn't go through. Try again.";
  }
}

export function sessionLabel(s: StaffSession): string {
  return sessionDevice(s).label;
}

/** Profile & security (wireframe 42). */
export function ProfileSecurity({ account, source, subtitle }: { account: StaffAccount; source: AccountSource; subtitle: string }) {
  const router = useRouter();
  const initial = { name: account.full_name, email: account.email, phone: account.phone ?? "", language: account.language, timezone: account.timezone };
  const [profile, setProfile] = useState(initial);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [dialog, setDialog] = useState<"codes" | "method" | "everywhere" | null>(null);

  const profileDirty = JSON.stringify(profile) !== JSON.stringify(initial);
  const pwStarted = Boolean(pw.current || pw.next || pw.confirm);
  const pwError = !pwStarted
    ? null
    : !pw.current
      ? "Enter your current password."
      : pw.next.length < MIN_PASSWORD
        ? `New password needs at least ${MIN_PASSWORD} characters.`
        : pw.next !== pw.confirm
          ? "The new passwords don't match."
          : pw.next === pw.current
            ? "Pick a password you haven't used here."
            : null;
  const dirty = profileDirty || pwStarted;
  const tfa = account.two_factor;

  function discard() {
    setProfile(initial);
    setPw({ current: "", next: "", confirm: "" });
    setError(null);
  }

  function save() {
    if (pwError) {
      setError(pwError);
      return;
    }
    setError(null);
    startTransition(async () => {
      if (profileDirty) {
        const err = await send("/api/v1/ops/me/account/", "PATCH", {
          full_name: profile.name.trim(),
          email: profile.email.trim(),
          phone: profile.phone.trim(),
          language: profile.language,
          timezone: profile.timezone,
        });
        if (err) {
          setError(`Profile: ${err}`);
          return;
        }
      }
      if (pwStarted) {
        const err = await send("/api/v1/ops/me/password/", "POST", { current_password: pw.current, new_password: pw.next });
        if (err) {
          setError(`Password: ${err === "That didn't go through. Try again." ? "Check your current password and try again." : err}`);
          return;
        }
        setPw({ current: "", next: "", confirm: "" });
      }
      toast.success(pwStarted ? "Saved - your password is changed" : "Profile saved");
      router.refresh();
    });
  }

  async function signOut(id: string) {
    const err = await send(`/api/v1/auth/staff/sessions/${id}/`, "DELETE");
    if (err) toast.error(err);
    else {
      toast.success("Signed out that device");
      router.refresh();
    }
  }

  const others = account.sessions.filter((s) => !s.current);

  return (
    <AccountFrame
      tab="profile"
      subtitle={subtitle}
      dirty={dirty}
      actions={
        <>
          <Button intent="ghost" size="desktop" disabled={!dirty || pending} onClick={discard} className="flex-1 sm:flex-none">
            Discard
          </Button>
          <Button size="desktop" loading={pending} disabled={!dirty} onClick={save} className="flex-1 sm:flex-none">
            Save changes
          </Button>
        </>
      }
    >
      {error ? <Callout tone="error">{error}</Callout> : null}
      {source === "basic" ? (
        <p className="px-1 text-caption text-secondary-text">Showing the basics from your sign-in. Phone, language, timezone and 2FA details appear once the account endpoint is live.</p>
      ) : null}

      <AccountCard title="Profile">
        <div className="mb-4">
          <AvatarEditor
            name={account.full_name || account.email}
            url={account.avatar_url}
            hint="Shown in the console and to buyers when you reply to them."
            sign={() => signUpload("avatars")}
            save={(url) => send("/api/v1/ops/me/account/", "PATCH", { avatar_url: url })}
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field quiet label="Full name">
            {(f) => <Input {...f} value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} autoComplete="name" />}
          </Field>
          <Field quiet label="Work email" hint={profile.email !== initial.email ? "We'll email the new address to confirm it." : undefined}>
            {(f) => <Input {...f} type="email" value={profile.email} onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} autoComplete="email" />}
          </Field>
          <Field quiet label="Phone">
            {(f) => <Input {...f} inputMode="tel" value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} autoComplete="tel" className="font-mono" />}
          </Field>
          <Field quiet label="Role">
            {(f) => (
              <Select {...f} disabled value="role">
                <option value="role">{account.role ?? "No role"}</option>
              </Select>
            )}
          </Field>
          <Field quiet label="Language">
            {(f) => (
              <Select {...f} value={profile.language} onChange={(e) => setProfile((p) => ({ ...p, language: e.target.value }))}>
                {LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field quiet label="Timezone">
            {(f) => (
              <Select {...f} value={profile.timezone} onChange={(e) => setProfile((p) => ({ ...p, timezone: e.target.value }))}>
                {(TIMEZONES.some((t) => t.value === profile.timezone) ? TIMEZONES : [{ value: profile.timezone, label: profile.timezone }, ...TIMEZONES]).map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <InfoNote>Your role is set by an owner in Admin users - you cannot change it here.</InfoNote>
      </AccountCard>

      <AccountCard title="Password">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field quiet label="Current password">
            {(f) => <Input {...f} type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))} />}
          </Field>
          <Field quiet label="New password">
            {(f) => <Input {...f} type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} />}
          </Field>
          <Field quiet label="Confirm new password" error={pwStarted && pw.confirm && pw.next !== pw.confirm ? "Doesn't match." : undefined}>
            {(f) => <Input {...f} type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))} />}
          </Field>
        </div>
        <p className="-mt-2 text-caption text-secondary-text">
          {account.password_changed_at ? `Last changed ${format(parseISO(account.password_changed_at), "d MMM yyyy")} · ` : ""}
          {MIN_PASSWORD} characters minimum
        </p>
      </AccountCard>

      <AccountCard title="Two-factor authentication" action={tfa.required ? <span className="font-semibold text-accent text-body">Required for your role</span> : undefined}>
        <dl className="text-body">
          {[
            ["Method", tfa.active ? `${tfa.method === "authenticator" ? "Authenticator app" : "SMS code"} · active` : "Off", tfa.active ? "text-signal-good" : "text-signal-bad"],
            [
              "Backup codes",
              tfa.backup_codes_remaining === null ? "-" : `${tfa.backup_codes_remaining} of ${tfa.backup_codes_total ?? 10} unused`,
              tfa.backup_codes_remaining !== null && tfa.backup_codes_remaining <= 3 ? "text-signal-urgent" : "text-ink",
            ],
            ["Recovery phone", tfa.recovery_phone ? formatNational(tfa.recovery_phone) : "-", "font-mono text-ink"],
          ].map(([label, value, cls]) => (
            <div key={label} className="flex items-center justify-between gap-3 border-border-hairline border-b py-2">
              <dt className="text-secondary-text">{label}</dt>
              <dd className={`font-semibold ${cls}`}>{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap gap-2">
          <Button intent="ghost" size="desktop" disabled={!tfa.active} onClick={() => setDialog("codes")}>
            Regenerate backup codes
          </Button>
          <Button intent="ghost" size="desktop" onClick={() => setDialog("method")}>
            {tfa.active ? "Change method" : "Turn on 2FA"}
          </Button>
        </div>
      </AccountCard>

      <AccountCard title="Signed-in devices">
        <div className="hidden overflow-x-auto rounded-box border border-border-card md:block">
          <table className="w-full min-w-[560px] border-collapse text-body">
            <thead className="border-border-hairline border-b bg-table-head">
              <tr>
                <th className={`${HEAD} pl-3`}>Device</th>
                <th className={HEAD}>Where</th>
                <th className={HEAD}>Last used</th>
                <th className={HEAD}>
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {account.sessions.map((s) => (
                <tr key={s.id} className="border-border-hairline border-b last:border-0">
                  <td className="px-3 py-2.5 text-ink">{sessionLabel(s)}</td>
                  <td className="px-3 py-2.5 text-ink">
                    <PlaceLabel row={s} withIp={!placeOf(s).label} empty="-" />
                  </td>
                  <td className="px-3 py-2.5 text-ink">{lastUsedLabel(s.last_used, s.current)}</td>
                  <td className="px-3 py-2.5">
                    {s.current ? (
                      <Pill tone="good" className="rounded-input-sm px-1.5 font-semibold">
                        Current
                      </Pill>
                    ) : (
                      <button type="button" onClick={() => signOut(s.id)} className="font-semibold text-signal-bad hover:underline">
                        Sign out
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <MobileRows>
          {account.sessions.map((s) => (
            <MobileRow
              key={s.id}
              title={sessionLabel(s)}
              meta={`${placeOf(s).label || s.ip || "-"} · ${lastUsedLabel(s.last_used, s.current)}`}
              trailing={
                s.current ? (
                  <Pill tone="good" className="rounded-input-sm px-1.5 font-semibold">
                    Current
                  </Pill>
                ) : undefined
              }
              status={
                s.current ? undefined : (
                  <button type="button" onClick={() => signOut(s.id)} className="font-semibold text-signal-bad text-body">
                    Sign out
                  </button>
                )
              }
            />
          ))}
        </MobileRows>
        <button
          type="button"
          onClick={() => setDialog("everywhere")}
          className="h-input-mobile rounded-btn-desktop border border-callout-error-border font-semibold text-body text-signal-bad hover:bg-callout-error lg:h-input-desktop"
        >
          Sign out everywhere
        </button>
        {anyGeolocated(account.sessions) ? <GeoAttribution /> : null}
      </AccountCard>

      {dialog === "codes" ? <BackupCodesDialog remaining={tfa.backup_codes_remaining} onClose={() => setDialog(null)} /> : null}
      {dialog === "method" ? <ChangeMethodDialog current={tfa.method} phone={account.phone ?? ""} onClose={() => setDialog(null)} /> : null}
      {dialog === "everywhere" ? <SignOutEverywhereDialog others={others.length} onClose={() => setDialog(null)} /> : null}
    </AccountFrame>
  );
}

/** Regenerate backup codes: confirm, then show the new codes once. */
function BackupCodesDialog({ remaining, onClose }: { remaining: number | null; onClose: () => void }) {
  const router = useRouter();
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const pretty = (c: string) => c.replace(/\s+/g, "").replace(/^(\d{4})(\d+)$/, "$1 $2");

  function generate() {
    setError(null);
    startTransition(async () => {
      try {
        const data = await rawJson<{ codes: string[] }>("/api/v1/ops/me/2fa/backup-codes/", { method: "POST" });
        setCodes(data.codes);
      } catch (e) {
        setError(e instanceof Error && /^40[45]/.test(e.message) ? "This needs a backend endpoint that isn't live yet." : "Couldn't make new codes. Try again.");
      }
    });
  }

  function download() {
    if (!codes) return;
    const text = `Ekatostore Ops backup codes - ${new Date().toISOString().slice(0, 10)}\nEach code works once.\n\n${codes.map(pretty).join("\n")}\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "ekatostore-backup-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  const done = () => {
    onClose();
    router.refresh();
  };

  return (
    <Dialog
      open
      onClose={pending ? () => undefined : codes ? done : onClose}
      size="md"
      hideClose
      title="Regenerate backup codes"
      description={
        codes
          ? "Save these somewhere safe - they won't be shown again."
          : `${remaining !== null ? `Your ${remaining} remaining code${remaining === 1 ? "" : "s"}` : "Your current codes"} stop working immediately. Save the new ones somewhere safe.`
      }
      footer={
        codes ? (
          <>
            <Button intent="ghost" size="desktop" onClick={done}>
              Close
            </Button>
            <Button size="desktop" onClick={done}>
              I have saved them
            </Button>
          </>
        ) : (
          <>
            <Button intent="ghost" size="desktop" disabled={pending} onClick={onClose}>
              Cancel
            </Button>
            <Button size="desktop" loading={pending} onClick={generate}>
              Make new codes
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <Callout tone="error">{error}</Callout> : null}
        {codes ? (
          <>
            <ol className="grid grid-cols-2 gap-2" aria-label="Backup codes">
              {codes.map((c) => (
                <li key={c} className="rounded-box border border-border py-2.5 text-center font-mono text-body-lg text-ink tracking-wide">
                  {pretty(c)}
                </li>
              ))}
            </ol>
            <div className="flex gap-2">
              <Button
                intent="ghost"
                size="desktop"
                onClick={() => {
                  navigator.clipboard.writeText(codes.map(pretty).join("\n")).then(() => toast.success("Codes copied"));
                }}
              >
                Copy all
              </Button>
              <Button intent="ghost" size="desktop" onClick={download}>
                Download .txt
              </Button>
            </div>
          </>
        ) : null}
        <InfoNote tone="warn">Each code works once. Ekatostore staff will never ask you for one.</InfoNote>
      </div>
    </Dialog>
  );
}

/** Change 2FA method: SMS uses POST auth/staff/2fa/enable/; the authenticator app is a proposed endpoint. */
function ChangeMethodDialog({ current, phone, onClose }: { current: "authenticator" | "sms" | "none"; phone: string; onClose: () => void }) {
  const router = useRouter();
  const [method, setMethod] = useState<"authenticator" | "sms">(current === "sms" ? "authenticator" : "sms");
  const [number, setNumber] = useState(phone);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function go() {
    setError(null);
    startTransition(async () => {
      const err =
        method === "sms"
          ? await send("/api/v1/auth/staff/2fa/enable/", "POST", { phone_2fa: number.trim() })
          : await send("/api/v1/ops/me/2fa/method/", "POST", { method: "authenticator" });
      if (err) {
        setError(err);
        return;
      }
      toast.success(method === "sms" ? "SMS codes are on for your account" : "Scan the code we sent to finish setting up your app");
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      open
      onClose={pending ? () => undefined : onClose}
      size="md"
      hideClose
      title={current === "none" ? "Turn on two-factor" : "Change two-factor method"}
      description="Codes protect sign-in and money actions."
      footer={
        <>
          <Button intent="ghost" size="desktop" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button size="desktop" loading={pending} disabled={method === "sms" && number.replace(/\D/g, "").length < 9} onClick={go}>
            Continue
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {error ? <Callout tone="error">{error}</Callout> : null}
        <RadioCards
          label="Method"
          value={method}
          onValueChange={setMethod}
          options={[
            { value: "authenticator", title: "Authenticator app", hint: "Google Authenticator, 1Password, Authy - works offline" },
            { value: "sms", title: "SMS code", hint: "A 6-digit code texted to your phone" },
          ]}
        />
        {method === "sms" ? (
          <Field quiet label="Phone for codes">
            {(f) => <Input {...f} inputMode="tel" value={number} onChange={(e) => setNumber(e.target.value)} className="font-mono" />}
          </Field>
        ) : null}
      </div>
    </Dialog>
  );
}

/** Sign out every other device (POST auth/staff/sessions/revoke-others/), optionally this one too. */
function SignOutEverywhereDialog({ others, onClose }: { others: number; onClose: () => void }) {
  const router = useRouter();
  const [alsoHere, setAlsoHere] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function go() {
    setError(null);
    startTransition(async () => {
      const err = await send("/api/v1/auth/staff/sessions/revoke-others/", "POST");
      if (err) {
        setError(err);
        return;
      }
      if (alsoHere) {
        await staffLogout();
        router.push("/ops/login");
        return;
      }
      toast.success("Signed out of every other device");
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      open
      onClose={pending ? () => undefined : onClose}
      size="md"
      hideClose
      title="Sign out everywhere?"
      description={`Ends ${others} other session${others === 1 ? "" : "s"}. Anyone using them has to sign in again, with 2FA.`}
      footer={
        <>
          <Button intent="ghost" size="desktop" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button intent="critical" size="desktop" loading={pending} onClick={go}>
            Sign out {alsoHere ? "everywhere" : "other devices"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {error ? <Callout tone="error">{error}</Callout> : null}
        <label className="flex items-center gap-2 text-body text-ink">
          <input type="checkbox" checked={alsoHere} onChange={(e) => setAlsoHere(e.target.checked)} className="size-4 accent-accent" />
          Sign out on this device too
        </label>
      </div>
    </Dialog>
  );
}
