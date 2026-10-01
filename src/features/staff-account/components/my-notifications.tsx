"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Select, TimePicker, ToggleRow } from "@/components/ui";
import { rawJson } from "@/lib/api/raw";
import { cn } from "@/lib/cn";
import { formatNational } from "@/lib/format/phone";

import { type AlertDef, CHANNELS, channelEnabled, isOn, setCell } from "../notification-prefs";
import type { MyNotificationPrefs } from "../types";
import { AccountCard, AccountFrame } from "./account-frame";

const TIMES = ["06:00", "07:00", "08:00", "09:00"];

/**
 * My notifications - personal alert routing. Which channels reach you,
 * which alerts you get on each (only alerts for areas your role can see),
 * the daily digest and your quiet hours. Saved with PUT ops/me/notifications/
 * (proposed); starts from the team defaults until then.
 */
export function MyNotifications({
  subtitle,
  initial,
  saved,
  alerts,
  email,
  phone,
  appDevices,
  canTeamSettings,
}: {
  subtitle: string;
  initial: MyNotificationPrefs;
  /** False when these are the defaults (nothing saved yet). */
  saved: boolean;
  alerts: AlertDef[];
  email: string;
  phone: string | null;
  appDevices: number;
  canTeamSettings: boolean;
}) {
  const router = useRouter();
  const [prefs, setPrefs] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dirty = JSON.stringify(prefs) !== JSON.stringify(initial);
  const groups = useMemo(() => [...new Set(alerts.map((a) => a.group))], [alerts]);

  function save() {
    setError(null);
    startTransition(async () => {
      try {
        await rawJson("/api/v1/ops/me/notifications/", { method: "PUT", body: JSON.stringify(prefs) });
        toast.success("Notification preferences saved");
        router.refresh();
      } catch (e) {
        setError(e instanceof Error && /^40[45]/.test(e.message) ? "Saving needs the notification-preferences endpoint, which isn't live yet." : "Couldn't save. Try again.");
      }
    });
  }

  const setChannel = (key: "email" | "push" | "sms", on: boolean) => setPrefs((p) => ({ ...p, channels: { ...p.channels, [key]: on } }));

  return (
    <AccountFrame
      tab="notifications"
      subtitle={subtitle}
      dirty={dirty}
      actions={
        <>
          <Button intent="ghost" size="desktop" disabled={!dirty || pending} onClick={() => setPrefs(initial)} className="flex-1 sm:flex-none">
            Discard
          </Button>
          <Button size="desktop" loading={pending} disabled={!dirty} onClick={save} className="flex-1 sm:flex-none">
            Save changes
          </Button>
        </>
      }
    >
      {error ? <Callout tone="error">{error}</Callout> : null}
      {!saved ? <p className="px-1 text-caption text-secondary-text">You’re on your team’s defaults. Change anything below to make it yours.</p> : null}

      <AccountCard title="Where your alerts reach you">
        <ToggleRow checked={prefs.channels.email} onCheckedChange={(v) => setChannel("email", v)} title={`Email · ${email}`} hint="Security alerts are always emailed, even with this off." />
        <ToggleRow
          checked={prefs.channels.push}
          onCheckedChange={(v) => setChannel("push", v)}
          disabled={appDevices === 0}
          title={`Push · Ekatostore Ops app${appDevices ? ` on ${appDevices} device${appDevices === 1 ? "" : "s"}` : ""}`}
          hint={appDevices ? "Instant, free. Respects your quiet hours." : "Sign in to the Ekatostore Ops app on your phone to get push alerts."}
        />
        <ToggleRow
          checked={prefs.channels.sms}
          onCheckedChange={(v) => setChannel("sms", v)}
          disabled={!phone}
          title={`SMS${phone ? ` · ${formatNational(phone)}` : ""}`}
          hint={phone ? "For urgent money alerts when you're away from the dashboard." : "Add a phone number on Profile & security first."}
        />
      </AccountCard>

      <AccountCard title="What you're alerted about">
        <p className="-mt-2 text-caption text-secondary-text">Only alerts for areas your role can see are listed.</p>
        <div className="hidden overflow-x-auto rounded-box border border-border-card md:block">
          <table className="w-full min-w-[560px] border-collapse text-body">
            <thead className="border-border-hairline border-b bg-table-head">
              <tr>
                <th className="type-table-head px-3 py-2.5 text-left">Alert</th>
                {CHANNELS.map((c) => (
                  <th key={c.key} className={cn("type-table-head w-24 px-3 py-2.5 text-center", !channelEnabled(prefs, c.key) && "opacity-50")}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            {groups.map((g) => (
              <tbody key={g}>
                <tr className="border-border-hairline border-b bg-table-head/50">
                  <th colSpan={5} scope="colgroup" className="px-3 py-1.5 text-left font-semibold text-caption text-secondary-text uppercase tracking-wide">
                    {g}
                  </th>
                </tr>
                {alerts
                  .filter((a) => a.group === g)
                  .map((a) => (
                    <tr key={a.key} className="border-border-hairline border-b last:border-0">
                      <td className="px-3 py-2.5">
                        <span className="text-ink">{a.label}</span>
                        {a.hint ? <span className="block text-caption text-secondary-text">{a.hint}</span> : null}
                      </td>
                      {CHANNELS.map((c) => {
                        const locked = a.locked?.includes(c.key);
                        return (
                          <td key={c.key} className="px-3 py-2.5 text-center">
                            <input
                              type="checkbox"
                              aria-label={`${a.label} by ${c.label}`}
                              checked={isOn(prefs, a, c.key)}
                              disabled={locked || !channelEnabled(prefs, c.key)}
                              title={locked ? "Security alerts are always emailed" : undefined}
                              onChange={(e) => setPrefs((p) => setCell(p, a, c.key, e.target.checked))}
                              className="size-3.5 accent-accent disabled:opacity-40"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
              </tbody>
            ))}
          </table>
        </div>
        <div className="flex flex-col gap-4 md:hidden">
          {groups.map((g) => (
            <div key={g} className="flex flex-col gap-2">
              <span className="font-semibold text-caption text-secondary-text uppercase tracking-wide">{g}</span>
              {alerts
                .filter((a) => a.group === g)
                .map((a) => (
                  <div key={a.key} className="rounded-box border border-border-card px-3 py-2.5">
                    <p className="text-body text-ink">{a.label}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {CHANNELS.map((c) => {
                        const on = isOn(prefs, a, c.key);
                        const locked = a.locked?.includes(c.key) || !channelEnabled(prefs, c.key);
                        return (
                          <button
                            key={c.key}
                            type="button"
                            aria-pressed={on}
                            disabled={locked}
                            onClick={() => setPrefs((p) => setCell(p, a, c.key, !on))}
                            className={cn(
                              "rounded-chip border px-2.5 py-1 text-caption",
                              on ? "border-accent bg-accent/10 font-semibold text-accent" : "border-border text-secondary-text",
                              locked && "opacity-50",
                            )}
                          >
                            {c.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          ))}
        </div>
      </AccountCard>

      <AccountCard title="Daily digest">
        <ToggleRow
          checked={prefs.digest.enabled}
          onCheckedChange={(v) => setPrefs((p) => ({ ...p, digest: { ...p.digest, enabled: v } }))}
          title={`Email me the ${prefs.digest.time} ops digest`}
          hint="Campaigns closing today, MOQ actions waiting, refunds due - one email instead of many."
        />
        {prefs.digest.enabled ? (
          <div className="grid max-w-md grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="font-medium text-label text-secondary-text">Time</span>
              <Select value={prefs.digest.time} onChange={(e) => setPrefs((p) => ({ ...p, digest: { ...p.digest, time: e.target.value } }))}>
                {TIMES.map((t) => (
                  <option key={t} value={t}>
                    {t} GMT
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-medium text-label text-secondary-text">Days</span>
              <Select value={prefs.digest.days} onChange={(e) => setPrefs((p) => ({ ...p, digest: { ...p.digest, days: e.target.value as "weekdays" | "daily" } }))}>
                <option value="weekdays">Weekdays</option>
                <option value="daily">Every day</option>
              </Select>
            </label>
          </div>
        ) : null}
      </AccountCard>

      <AccountCard title="Quiet hours">
        <ToggleRow
          checked={prefs.quiet_hours.enabled}
          onCheckedChange={(v) => setPrefs((p) => ({ ...p, quiet_hours: { ...p.quiet_hours, enabled: v } }))}
          title="Hold push and SMS overnight"
          hint="Money and security alerts always come through."
        />
        {prefs.quiet_hours.enabled ? (
          <div className="flex flex-wrap items-center gap-2">
            <TimePicker label="Quiet from" value={prefs.quiet_hours.start} onValueChange={(v) => setPrefs((p) => ({ ...p, quiet_hours: { ...p.quiet_hours, start: v } }))} />
            <span className="text-body text-secondary-text">to</span>
            <TimePicker label="Quiet until" value={prefs.quiet_hours.end} onValueChange={(v) => setPrefs((p) => ({ ...p, quiet_hours: { ...p.quiet_hours, end: v } }))} />
            <span className="text-body text-secondary-text">your time</span>
          </div>
        ) : null}
      </AccountCard>

      <p className="px-1 text-caption text-secondary-text">
        Who gets which alert by default is set for the whole team
        {canTeamSettings ? (
          <>
            {" "}
            in{" "}
            <Link href="/ops/settings?tab=notifications" className="text-accent hover:underline">
              Settings → Notifications
            </Link>
          </>
        ) : " by an owner"}
        . Your choices here only affect you.
      </p>
    </AccountFrame>
  );
}
