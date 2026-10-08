"use client";

import { Laptop, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui";
import { Flag } from "@/components/ui/country-select";
import { signOutEverywhere } from "@/features/auth/actions";

import { type DeviceSession, signOutDevice, signOutOthers } from "../session-actions";

const when = (iso?: string) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
const isPhone = (ua = "") => /iphone|android|mobile/i.test(ua);

/** Devices signed in + recent account changes, with sign-out controls. */
export function SecurityPanel({ sessions, activity }: { sessions: DeviceSession[]; activity: { what: string; at: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: { detail: string } }>, done: string, then?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.error?.detail ?? "Couldn't sign out");
      toast.success(done);
      if (then) then();
      else router.refresh();
    });
  const others = sessions.filter((s) => !s.current).length;
  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="devices" className="rounded-card border border-border-card bg-surface p-4">
        <h2 id="devices" className="font-bold text-body text-ink">Devices signed in</h2>
        <ul className="mt-2 flex flex-col divide-y divide-border-hairline">
          {sessions.map((s) => {
            const Icon = isPhone(s.user_agent) ? Smartphone : Laptop;
            return (
              <li key={s.id} className="flex items-center gap-3 py-3">
                <Icon className="size-5 shrink-0 text-secondary-text" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-body text-ink">
                    {s.device || s.user_agent?.slice(0, 60) || "Unknown device"} {s.current ? <span className="text-caption text-signal-good">· this device</span> : null}
                  </span>
                  <span className="flex items-center gap-1.5 text-caption text-secondary-text">
                    {s.location_info?.country_code ? <Flag code={s.location_info.country_code} /> : null}
                    <span className="truncate">{[s.location, `last active ${when(s.last_active_at)}`].filter(Boolean).join(" · ")}</span>
                  </span>
                </span>
                {!s.current ? (
                  <Button intent="ghost" size="desktop" disabled={pending} onClick={() => run(() => signOutDevice(s.id), "Signed out that device")}>
                    Sign out
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          {others ? (
            <Button intent="secondary" size="desktop" loading={pending} onClick={() => run(signOutOthers, "Signed out your other devices")}>
              Sign out all other devices
            </Button>
          ) : null}
          <Button intent="ghost" size="desktop" disabled={pending} onClick={() => run(signOutEverywhere, "Signed out everywhere", () => (window.location.href = "/login"))}>
            Sign out everywhere
          </Button>
        </div>
      </section>
      <section aria-labelledby="changes" className="rounded-card border border-border-card bg-surface p-4">
        <h2 id="changes" className="font-bold text-body text-ink">Recent account changes</h2>
        {activity.length ? (
          <ul className="mt-2 flex flex-col gap-1.5">
            {activity.map((a, i) => (
              <li key={i} className="flex justify-between gap-3 text-body">
                <span className="text-ink">{a.what}</span>
                <span className="shrink-0 text-caption text-secondary-text">{when(a.at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-body text-secondary-text">No changes recently.</p>
        )}
        <p className="mt-3 text-caption text-muted">Something here wasn’t you? Use “Sign out everywhere”, then contact support.</p>
      </section>
    </div>
  );
}
