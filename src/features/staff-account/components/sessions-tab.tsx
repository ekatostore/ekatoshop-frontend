"use client";

import { format, parseISO } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, KpiCard, KpiGrid, MobileRow, MobileRows, Pill } from "@/components/ui";
import { rawJson } from "@/lib/api/raw";
import { cn } from "@/lib/cn";

import { anyGeolocated, placeOf, placeText } from "../location";
import type { LoginEvent, StaffSession } from "../types";
import { lastUsedLabel, sessionDevice } from "../ua";
import { AccountCard, AccountFrame } from "./account-frame";
import { DeviceIcon, GeoAttribution, PlaceLabel } from "./session-bits";
const RESULT: Record<LoginEvent["result"], { label: string; cls: string }> = {
  success: { label: "Signed in", cls: "text-signal-good" },
  failed_password: { label: "Wrong password", cls: "text-signal-bad" },
  failed_2fa: { label: "Wrong 2FA code", cls: "text-signal-bad" },
  blocked: { label: "Blocked - too many tries", cls: "text-signal-bad" },
};
const METHOD: Record<NonNullable<LoginEvent["method"]>, string> = {
  password_2fa: "Password + 2FA",
  password: "Password",
  backup_code: "Backup code",
  invite: "Invite link",
  reset: "Password reset",
};
const when = (iso: string) => format(parseISO(iso), "d MMM, HH:mm");

/**
 * Sessions - every device signed in as you (GET auth/staff/sessions/), with
 * per-device and "all others" sign-out, plus 30 days of sign-in history
 * (GET ops/me/login-history/) so unfamiliar sign-ins stand out. Device and
 * location come parsed from the backend ("Apple iPhone · Mobile Safari 17 ·
 * iOS 17.5", "Accra, GH").
 */
export function SessionsTab({ subtitle, sessions, history }: { subtitle: string; sessions: StaffSession[]; history: LoginEvent[] | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const sorted = [...sessions].sort((a, b) => Number(b.current) - Number(a.current) || (b.last_used ?? "").localeCompare(a.last_used ?? ""));
  const devices = new Set(sessions.map((s) => sessionDevice(s).label)).size;
  const failed = history?.filter((h) => h.result !== "success").length ?? null;
  const lastIn = history?.find((h) => h.result === "success");
  const current = sessions.find((s) => s.current);

  function signOut(id: string | "others") {
    setBusy(id);
    startTransition(async () => {
      try {
        await rawJson(id === "others" ? "/api/v1/auth/staff/sessions/revoke-others/" : `/api/v1/auth/staff/sessions/${id}/`, { method: id === "others" ? "POST" : "DELETE" });
        toast.success(id === "others" ? "Signed out of every other device" : "Signed out that device");
        router.refresh();
      } catch {
        toast.error("Couldn't sign that out. Try again.");
      } finally {
        setBusy(null);
      }
    });
  }

  return (
    <AccountFrame tab="sessions" subtitle={subtitle}>
      <KpiGrid>
        <KpiCard size="md" label="Active sessions" value={sessions.length} />
        <KpiCard size="md" label="Devices" value={devices} />
        <KpiCard
          size="md"
          label="Last sign-in"
          value={lastIn ? format(parseISO(lastIn.at), "d MMM") : current?.created_at ? format(parseISO(current.created_at), "d MMM") : "-"}
          sub={lastIn ? `${format(parseISO(lastIn.at), "HH:mm")} · ${placeOf(lastIn).label || lastIn.ip || "-"}` : undefined}
        />
        <KpiCard size="md" label="Failed sign-ins (30d)" value={failed ?? "-"} tone={failed ? "bad" : "ink"} emphasis={failed ? "bad" : undefined} />
      </KpiGrid>

      <AccountCard
        title="Active sessions"
        action={
          sessions.length > 1 ? (
            <Button intent="danger" size="desktop" loading={pending && busy === "others"} onClick={() => signOut("others")}>
              Sign out all others
            </Button>
          ) : undefined
        }
      >
        <ul className="flex flex-col">
          {sorted.map((s) => {
            const d = sessionDevice(s);
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-3 border-border-hairline border-b py-3 first:pt-0 last:border-0 last:pb-0">
                <DeviceIcon kind={d.kind} current={s.current} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-body text-ink">
                    {d.label}
                    {s.current ? (
                      <Pill tone="good" className="ml-2 rounded-input-sm px-1.5 font-semibold">
                        This device
                      </Pill>
                    ) : null}
                  </p>
                  <p className="flex flex-wrap items-center gap-x-1.5 text-caption text-secondary-text">
                    <PlaceLabel row={s} />
                    {s.created_at ? <span>· signed in {when(s.created_at)}</span> : null}
                    <span>· {s.current ? "active now" : `active ${lastUsedLabel(s.last_used, false).toLowerCase()}`}</span>
                  </p>
                </div>
                {!s.current ? (
                  <Button intent="ghost" size="desktop" loading={pending && busy === s.id} onClick={() => signOut(s.id)} className="text-signal-bad">
                    Sign out
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </AccountCard>

      <AccountCard title="Sign-in history · last 30 days">
        {history === null ? (
          <p className="text-body text-secondary-text">Sign-in history shows here once the backend records it.</p>
        ) : history.length === 0 ? (
          <p className="text-body text-secondary-text">No sign-ins in the last 30 days.</p>
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-box border border-border-card md:block">
              <table className="w-full min-w-[640px] border-collapse text-body">
                <thead className="border-border-hairline border-b bg-table-head">
                  <tr>
                    {["When", "Device", "Where", "Method", "Result"].map((h) => (
                      <th key={h} className="type-table-head whitespace-nowrap px-3 py-2.5 text-left">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.id} className={cn("border-border-hairline border-b last:border-0", h.result !== "success" && "bg-callout-error/40")}>
                      <td className="px-3 py-2.5 font-mono text-secondary-text">{when(h.at)}</td>
                      <td className="px-3 py-2.5 text-ink">{sessionDevice(h).label}</td>
                      <td className="px-3 py-2.5 text-ink">
                        <PlaceLabel row={h} empty="-" />
                      </td>
                      <td className="px-3 py-2.5 text-ink">{h.method ? METHOD[h.method] : "-"}</td>
                      <td className={cn("px-3 py-2.5 font-semibold", RESULT[h.result].cls)}>{RESULT[h.result].label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <MobileRows>
              {history.map((h) => (
                <MobileRow
                  key={h.id}
                  title={sessionDevice(h).label}
                  trailing={<span className={RESULT[h.result].cls}>{RESULT[h.result].label}</span>}
                  meta={`${when(h.at)} · ${placeText(h, "-")}${h.method ? ` · ${METHOD[h.method]}` : ""}`}
                />
              ))}
            </MobileRows>
          </>
        )}
      </AccountCard>

      {anyGeolocated([...sessions, ...(history ?? [])]) ? <GeoAttribution className="px-1" /> : null}

      <AccountCard title="Don't recognise something?">
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-body text-ink">
          <li>Sign that session out above - it ends immediately.</li>
          <li>
            <Link href="/ops/account" className="text-accent hover:underline">
              Change your password
            </Link>{" "}
            and regenerate your backup codes.
          </li>
          <li>Tell an owner. Every sign-in and money action is in the audit log.</li>
        </ol>
      </AccountCard>
    </AccountFrame>
  );
}
