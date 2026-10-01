"use client";

import { format, parseISO } from "date-fns";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Drawer, InfoNote, Skeleton } from "@/components/ui";
import { DeviceIcon, GeoAttribution, PlaceLabel } from "@/features/staff-account/components/session-bits";
import { anyGeolocated } from "@/features/staff-account/location";
import type { ApiSession, StaffSession } from "@/features/staff-account/types";
import { fromApiSession, lastUsedLabel, sessionDevice } from "@/features/staff-account/ua";
import { rawJson } from "@/lib/api/raw";

import { signOutAllStaffSessions, signOutStaffSession } from "../session-actions";
import { staffSessionsPath } from "../staff-sessions";

export interface SessionsTarget {
  id: string;
  name: string;
  roleName: string;
}

const when = (iso: string) => format(parseISO(iso), "d MMM, HH:mm");
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

async function fetchSessions(userId: string): Promise<{ sessions: StaffSession[] } | { error: string }> {
  try {
    const data = await rawJson<ApiSession[] | { results?: ApiSession[] }>(staffSessionsPath(userId));
    const list = Array.isArray(data) ? data : (data?.results ?? []);
    return {
      sessions: list.map(fromApiSession).sort((a, b) => Number(b.current) - Number(a.current) || b.last_used.localeCompare(a.last_used)),
    };
  } catch (e) {
    const status = e instanceof Error ? e.message.slice(0, 3) : "";
    return {
      error:
        status === "403"
          ? "You don't have access to this person's sessions."
          : status === "404"
            ? "Couldn't find sessions for this person."
            : "Couldn't load sessions. Check your connection and try again.",
    };
  }
}

/**
 * Settings → Users → Sessions (settings_admin). Where a colleague is signed
 * in - device, approximate location, IP - with per-device and all-device
 * sign-out for edit access. Owners and money roles can only be signed out by
 * an Owner; the backend enforces it, this explains it.
 */
export function StaffSessionsDrawer({
  target,
  onClose,
  canEdit,
  protectedByRole,
}: {
  target: SessionsTarget | null;
  onClose: () => void;
  canEdit: boolean;
  protectedByRole: boolean;
}) {
  const userId = target?.id;
  const [sessions, setSessions] = useState<StaffSession[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [reload, setReload] = useState(0);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!userId) return;
    let live = true;
    setSessions(null);
    setLoadError(null);
    setActionError(null);
    setConfirmAll(false);
    void fetchSessions(userId).then((result) => {
      if (!live) return;
      if ("error" in result) setLoadError(result.error);
      else setSessions(result.sessions);
    });
    return () => {
      live = false;
    };
  }, [userId, reload]);

  const mayEnd = canEdit && !protectedByRole;
  const others = sessions?.filter((s) => !s.current) ?? [];
  const firstName = target?.name.split(/\s+/)[0] || "They";

  function endOne(s: StaffSession) {
    if (!target) return;
    setBusy(s.id);
    setActionError(null);
    startTransition(async () => {
      const res = await signOutStaffSession(target.id, s.id);
      setBusy(null);
      if (!res.ok) {
        setActionError(res.error.detail);
        return;
      }
      setSessions((prev) => prev?.filter((x) => x.id !== s.id) ?? prev);
      toast.success(`Signed out ${sessionDevice(s).label}`);
    });
  }

  function endAll() {
    if (!target) return;
    setBusy("all");
    setActionError(null);
    startTransition(async () => {
      const res = await signOutAllStaffSessions(target.id);
      setBusy(null);
      if (!res.ok) {
        setActionError(res.error.detail);
        return;
      }
      const ended = res.data.revoked ?? others.length;
      setSessions((prev) => prev?.filter((x) => x.current) ?? prev);
      setConfirmAll(false);
      toast.success(`Signed ${target.name} out of ${plural(ended, "device", "devices")}`);
    });
  }

  const footer =
    mayEnd && others.length > 0 ? (
      confirmAll ? (
        <div className="flex flex-col gap-3">
          <p className="text-body text-ink">
            {firstName} will have to sign in again on {plural(others.length, "device", "devices")}. This is recorded in the audit log.
          </p>
          <div className="flex gap-2">
            <Button intent="ghost" size="desktop" className="flex-1" disabled={pending} onClick={() => setConfirmAll(false)}>
              Cancel
            </Button>
            <Button intent="critical" size="desktop" className="flex-1" loading={pending && busy === "all"} onClick={endAll}>
              Sign out {others.length === 1 ? "device" : "all"}
            </Button>
          </div>
        </div>
      ) : (
        <Button intent="danger" size="desktop" block onClick={() => setConfirmAll(true)}>
          Sign out of all devices
        </Button>
      )
    ) : undefined;

  return (
    <Drawer open={target !== null} onClose={pending ? () => undefined : onClose} title="Sessions" footer={footer}>
      {target ? (
        <div className="flex flex-col gap-4">
          <p className="text-body text-secondary-text">
            {target.name} · {target.roleName}
            {sessions ? ` · ${plural(sessions.length, "active session", "active sessions")}` : ""}
          </p>

          {protectedByRole && canEdit ? (
            <InfoNote tone="warn">Only an Owner can sign out an Owner or Finance. You can still see where they&rsquo;re signed in.</InfoNote>
          ) : null}
          {actionError ? <Callout tone="error">{actionError}</Callout> : null}

          {loadError ? (
            <div className="flex flex-col items-start gap-3">
              <Callout tone="error">{loadError}</Callout>
              <Button intent="ghost" size="desktop" onClick={() => setReload((n) => n + 1)}>
                Try again
              </Button>
            </div>
          ) : sessions === null ? (
            <ul className="flex flex-col gap-4" aria-label="Loading sessions">
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex gap-3">
                  <Skeleton className="size-10 shrink-0" />
                  <div className="flex flex-1 flex-col gap-2 pt-1">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </li>
              ))}
            </ul>
          ) : sessions.length === 0 ? (
            <p className="text-body text-secondary-text">{firstName} isn&rsquo;t signed in on any device.</p>
          ) : (
            <ul className="flex flex-col">
              {sessions.map((s) => {
                const d = sessionDevice(s);
                return (
                  <li key={s.id} className="flex items-start gap-3 border-border-hairline border-b py-3 first:pt-0 last:border-0 last:pb-0">
                    <DeviceIcon kind={d.kind} current={s.current} />
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <p className="break-words font-semibold text-body text-ink">
                        {d.label}
                        {s.current ? <span className="font-normal text-secondary-text"> · your current session</span> : null}
                      </p>
                      <PlaceLabel row={s} className="text-caption text-secondary-text" />
                      <p className="text-caption text-secondary-text">
                        {s.created_at ? `Signed in ${when(s.created_at)} · ` : ""}
                        {s.current ? "active now" : `active ${lastUsedLabel(s.last_used, false).toLowerCase()}`}
                      </p>
                      {mayEnd && !s.current ? (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => endOne(s)}
                          className="mt-1 self-start font-semibold text-body text-signal-bad hover:underline disabled:opacity-50"
                        >
                          {pending && busy === s.id ? "Signing out…" : "Sign out"}
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {sessions && anyGeolocated(sessions) ? <GeoAttribution /> : null}
        </div>
      ) : null}
    </Drawer>
  );
}
