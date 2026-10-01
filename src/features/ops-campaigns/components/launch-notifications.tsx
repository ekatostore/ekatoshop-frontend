"use client";

import { useEffect, useMemo, useState } from "react";

import { Select, Switch } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { formatWhole, toPesewas } from "@/lib/format/money";

import type { AudienceReach, BroadcastCounts, PublishNotify } from "../types";

/**
 * Launch broadcast for a campaign going live. Reach per channel comes from
 * GET notifications/audiences/?category=; the choice becomes the `notify` body
 * of POST campaigns/{id}/publish/. Used by the create page's "Launch
 * notifications" card and inside the detail page's publish confirmation.
 */

export interface LaunchChoice {
  whatsappListId: string | null;
  push: boolean;
  sms: boolean;
}

interface Audiences {
  whatsapp: AudienceReach[];
  push: AudienceReach | null;
  sms: AudienceReach | null;
}

type Status = "idle" | "loading" | "ready" | "error";

const NONE: LaunchChoice = { whatsappListId: null, push: false, sms: false };
const count = (n: number) => new Intl.NumberFormat("en-GH").format(n);

function split(rows: AudienceReach[]): Audiences {
  return {
    whatsapp: rows.filter((r) => r.channel === "whatsapp" && r.list_id),
    push: rows.find((r) => r.channel === "push") ?? null,
    sms: rows.find((r) => r.channel === "sms") ?? null,
  };
}

/** WhatsApp list and push on by default; SMS costs money, so it starts off. */
function defaults(a: Audiences): LaunchChoice {
  return { whatsappListId: a.whatsapp[0]?.list_id ?? null, push: Boolean(a.push && a.push.size > 0), sms: false };
}

/**
 * Loads reach for a category and owns the channel choice. The choice resets to
 * the defaults whenever reach (re)loads. `enabled: false` skips the request - 
 * e.g. until the publish confirmation actually opens.
 */
export function useLaunchNotifications(category: string | null | undefined, enabled = true) {
  const [status, setStatus] = useState<Status>("idle");
  const [audiences, setAudiences] = useState<Audiences>({ whatsapp: [], push: null, sms: null });
  const [choice, setChoice] = useState<LaunchChoice>(NONE);

  useEffect(() => {
    if (!enabled) {
      setStatus("idle");
      return;
    }
    let cancelled = false;
    setStatus("loading");
    unwrap(api.GET("/api/v1/notifications/audiences/", { params: { query: category ? { category } : {} } }))
      .then((rows) => {
        if (cancelled) return;
        const next = split((rows ?? []) as AudienceReach[]);
        setAudiences(next);
        setChoice(defaults(next));
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setAudiences({ whatsapp: [], push: null, sms: null });
        setChoice(NONE);
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [category, enabled]);

  const derived = useMemo(() => {
    const list = audiences.whatsapp.find((w) => w.list_id === choice.whatsappListId) ?? null;
    const parts: { label: string; size: number }[] = [];
    if (list) parts.push({ label: "WhatsApp", size: list.size });
    if (choice.push && audiences.push) parts.push({ label: "push", size: audiences.push.size });
    if (choice.sms && audiences.sms) parts.push({ label: "SMS", size: audiences.sms.size });

    /** Publish body; null = publish without a broadcast (nothing picked, or reach unknown). */
    const notify: PublishNotify | null =
      status === "ready" && parts.length > 0
        ? { whatsapp_list_id: list?.list_id ?? null, push: choice.push, sms: choice.sms }
        : null;

    /** "9,652 · WhatsApp + push" for the confirmation row. */
    const reach =
      status !== "ready"
        ? "Not available"
        : parts.length === 0
          ? "No broadcast"
          : `${count(parts.reduce((n, p) => n + p.size, 0))} · ${parts.map((p) => p.label).join(" + ")}`;

    return { notify, reach };
  }, [audiences, choice, status]);

  return { status, audiences, choice, setChoice, ...derived };
}

export type LaunchNotificationsState = ReturnType<typeof useLaunchNotifications>;

function Row({
  label,
  detail,
  checked,
  disabled,
  onChange,
  children,
}: {
  label: string;
  detail: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5 py-2", disabled && "opacity-60")}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-body-sm text-ink">{label}</p>
          <p className="truncate font-mono text-caption text-secondary-text tabular-nums">{detail}</p>
        </div>
        <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} label={label} tone="success" />
      </div>
      {children}
    </div>
  );
}

/** The channel toggles. Controlled by `useLaunchNotifications`. */
export function LaunchNotificationsFields({ state, categoryPicked }: { state: LaunchNotificationsState; categoryPicked: boolean }) {
  const { status, audiences, choice, setChoice } = state;

  if (status === "loading" || status === "idle") {
    return <p className="text-caption text-secondary-text">Loading reach…</p>;
  }
  if (status === "error") {
    return (
      <p className="text-caption text-secondary-text">
        Reach couldn&apos;t be loaded, so it will go live without a broadcast. You can message buyers later with Nudge.
      </p>
    );
  }

  const selectedList = audiences.whatsapp.find((w) => w.list_id === choice.whatsappListId) ?? audiences.whatsapp[0] ?? null;
  const smsCost =
    audiences.sms?.unit_cost_ghs && audiences.sms.size > 0
      ? ` · ≈ ₵${formatWhole((toPesewas(audiences.sms.unit_cost_ghs) * audiences.sms.size) / 100)}`
      : "";

  return (
    <div className="flex flex-col divide-y divide-border-hairline">
      {!categoryPicked ? (
        <p className="pb-2 text-caption text-secondary-text">Pick a category to narrow reach to its buyers.</p>
      ) : null}
      <Row
        label="WhatsApp list"
        detail={selectedList ? `${selectedList.name || "List"} · ${count(selectedList.size)}` : "No list for this category"}
        checked={choice.whatsappListId !== null}
        disabled={!selectedList}
        onChange={(on) => setChoice((c) => ({ ...c, whatsappListId: on ? (selectedList?.list_id ?? null) : null }))}
      >
        {audiences.whatsapp.length > 1 && choice.whatsappListId !== null ? (
          <Select
            aria-label="WhatsApp list"
            value={choice.whatsappListId}
            onChange={(e) => setChoice((c) => ({ ...c, whatsappListId: e.target.value }))}
            className="h-8 pl-2 text-caption lg:h-8 lg:text-caption"
          >
            {audiences.whatsapp.map((w) => (
              <option key={w.list_id!} value={w.list_id!}>
                {w.name || "List"} ({count(w.size)})
              </option>
            ))}
          </Select>
        ) : null}
      </Row>
      <Row
        label="Push notification"
        detail={audiences.push ? `${count(audiences.push.size)} devices` : "Not set up"}
        checked={choice.push}
        disabled={!audiences.push}
        onChange={(on) => setChoice((c) => ({ ...c, push: on }))}
      />
      <Row
        label="SMS"
        detail={audiences.sms ? `${count(audiences.sms.size)} numbers${smsCost}` : "Not set up"}
        checked={choice.sms}
        disabled={!audiences.sms}
        onChange={(on) => setChoice((c) => ({ ...c, sms: on }))}
      />
      <p className="pt-2 text-caption text-secondary-text">Reach is an estimate. Sends when you publish.</p>
    </div>
  );
}

/** "1,240 WhatsApp · 8,412 push · 0 SMS" from a publish or nudge response. */
export function broadcastLine(counts: BroadcastCounts): string {
  const names: [keyof BroadcastCounts, string][] = [
    ["whatsapp", "WhatsApp"],
    ["push", "push"],
    ["sms", "SMS"],
    ["email", "email"],
  ];
  return names
    .filter(([key]) => counts[key] !== undefined)
    .map(([key, name]) => `${count(counts[key] ?? 0)} ${name}`)
    .join(" · ");
}
