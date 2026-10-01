"use client";

import { format, parseISO } from "date-fns";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui";
import { lastUsedLabel, sessionDevice } from "@/features/staff-account/ua";
import { placeOf } from "@/features/staff-account/location";
import type { ApiSession } from "@/features/staff-account/types";
import { cn } from "@/lib/cn";

import { revokeCustomerSession, signOutEverywhere, type RevokedSession } from "../actions";
import { REVOKED_KEY } from "../flow";

/** "15 Sep 09:46" in the buyer's own timezone (rendered in the browser, not the server). */
export function LocalTime({ iso }: { iso: string }) {
  const date = parseISO(iso);
  if (Number.isNaN(date.getTime())) return null;
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {format(date, "d MMM HH:mm")}
    </time>
  );
}

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
/** 2 → "Two other devices", 12 → "12 other devices". */
export function otherDevices(n: number, capital = true): string {
  const word = n < WORDS.length ? (WORDS[n] as string) : String(n);
  const w = capital ? word : word.toLowerCase();
  return `${w} other device${n === 1 ? "" : "s"}`;
}

/**
 * "Where you're signed in". After a reset every other session is already
 * ended, so normally this is this device plus the ones the reset signed out
 * (handed over from the reset in sessionStorage; a count if that's missing).
 * Anything still active elsewhere gets a Sign out button.
 */
export function SignedInDevices({ sessions, revoked }: { sessions: ApiSession[]; revoked: number }) {
  const [rows, setRows] = useState(sessions);
  const [busy, setBusy] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState<RevokedSession[]>([]);

  // One-time handoff from the reset - read, then forget.
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(REVOKED_KEY);
      window.sessionStorage.removeItem(REVOKED_KEY);
      const list = raw ? (JSON.parse(raw) as RevokedSession[]) : [];
      if (Array.isArray(list)) setSignedOut(list.slice(0, 20));
    } catch {
      // fall back to the count
    }
  }, []);
  const [, startTransition] = useTransition();
  const now = new Date();

  function signOut(id: string) {
    setBusy(id);
    startTransition(async () => {
      const res = await revokeCustomerSession(id);
      setBusy(null);
      if (!res.ok) {
        toast.error("That device couldn’t be signed out. Try again.");
        return;
      }
      setRows((r) => r.filter((s) => s.id !== id));
      toast.success("Signed out on that device.");
    });
  }

  const ordered = [...rows].sort((a, b) => Number(b.current) - Number(a.current));

  return (
    <section aria-labelledby="devices-heading" className="rounded-card border border-border-card bg-surface px-4 py-3.5 sm:px-5">
      <h2 id="devices-heading" className="font-semibold text-body-lg text-ink">
        Where you’re signed in
      </h2>
      <ul className="mt-1.5">
        {ordered.map((s) => {
          const device = sessionDevice(s);
          const place = placeOf(s).label;
          const meta = s.current ? ["active now", place].filter(Boolean).join(" · ") : [lastUsedLabel(s.last_active_at, false, now), place].filter(Boolean).join(" · ");
          return (
            <li key={s.id} className="flex items-center justify-between gap-3 border-border-hairline border-b py-3 last:border-0">
              <div className="min-w-0">
                <p className="truncate text-body-lg text-ink">{s.current ? `This device · ${device.label}` : device.label}</p>
                <p className={cn("mt-0.5 font-mono text-caption", s.current ? "text-signal-good" : "text-secondary-text")}>{meta}</p>
              </div>
              {s.current ? (
                <span className="shrink-0 font-semibold text-caption text-muted">Current</span>
              ) : (
                <button
                  type="button"
                  onClick={() => signOut(s.id)}
                  disabled={busy === s.id}
                  className="shrink-0 font-semibold text-accent text-body hover:underline disabled:opacity-50"
                >
                  {busy === s.id ? "Signing out…" : "Sign out"}
                </button>
              )}
            </li>
          );
        })}
        {signedOut.map((s, i) => (
          <li key={s.id ?? `revoked-${i}`} className="flex items-center justify-between gap-3 border-border-hairline border-b py-3 last:border-0">
            <div className="min-w-0">
              <p className="truncate text-body-lg text-ink">{s.device?.trim() || "Another device"}</p>
              <p className="mt-0.5 font-mono text-caption text-secondary-text">{["signed out just now", s.location].filter(Boolean).join(" · ")}</p>
            </div>
          </li>
        ))}
        {signedOut.length === 0 && revoked > 0 ? (
          <li className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="text-body-lg text-ink">{otherDevices(revoked)}</p>
              <p className="mt-0.5 font-mono text-caption text-secondary-text">signed out just now</p>
            </div>
          </li>
        ) : null}
      </ul>
    </section>
  );
}

/** Primary "Go to my orders" and the secondary "Sign out everywhere". */
export function PasswordUpdatedActions({ continueHref }: { continueHref: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function everywhere() {
    startTransition(async () => {
      const res = await signOutEverywhere();
      if (!res.ok) {
        toast.error("Couldn’t sign out your other devices. You’re still signed in here - try again.");
        return;
      }
      router.replace("/login");
    });
  }

  return (
    <div className="flex flex-col gap-2.5">
      <Button size="mobile" block className="lg:h-11" onClick={() => router.replace(continueHref)}>
        Go to my orders
      </Button>
      <Button intent="ghost" size="mobile" block loading={pending} className="lg:h-11" onClick={everywhere}>
        Sign out everywhere
      </Button>
    </div>
  );
}
