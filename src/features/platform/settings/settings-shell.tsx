"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, type ReactNode, useContext, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout } from "@/components/ui";
import { saveTemplate } from "@/features/messaging/actions";
import { channelsOf } from "@/features/messaging/sms";
import type { MessageTemplate } from "@/features/messaging/types";
import { cn } from "@/lib/cn";

import { updateSettings } from "../actions";
import type { Settings, SettingsGroupName } from "../types";
import { changedKeys, coerce, SETTING_KEYS, settingKey } from "./keys";

export type SettingsTabKey = "campaigns" | "refunds" | "money" | "tax" | "notifications";

export const SETTINGS_TABS: { value: SettingsTabKey; label: string }[] = [
  { value: "campaigns", label: "Campaigns" },
  { value: "refunds", label: "Refunds" },
  { value: "money", label: "Money" },
  { value: "tax", label: "Tax & duty" },
  { value: "notifications", label: "Notifications" },
];

interface Ctx {
  get: <T = unknown>(group: SettingsGroupName, key: string) => T;
  set: (group: SettingsGroupName, key: string, value: unknown) => void;
  canEdit: boolean;
  /** Notification matrix edits: template id → channels. */
  templateChannels: (template: MessageTemplate) => string[];
  setTemplateChannels: (id: string, channels: string[]) => void;
}

const SettingsCtx = createContext<Ctx | null>(null);

export function useSettings(): Ctx {
  const ctx = useContext<Ctx | null>(SettingsCtx);
  if (!ctx) throw new Error("useSettings outside SettingsShell");
  return ctx;
}

function initialDraft(settings: Settings): Record<SettingsGroupName, Record<string, unknown>> {
  const out = { campaign: {}, refund: {}, money: {}, tax: {}, notifications: {} } as Record<SettingsGroupName, Record<string, unknown>>;
  for (const def of SETTING_KEYS) out[def.group][def.key] = coerce(def, settings[def.group]?.[def.key]);
  return out;
}

/**
 * Settings frame (wireframe 40): title, "{Tab} · last edited by …", Discard /
 * Save changes, and the tab strip. Holds one draft for every group; Save
 * sends only changed keys per group (PUT platform/settings/{group}/ is a
 * partial merge) plus any notification-matrix template changes.
 */
export function SettingsShell({
  tab,
  settings,
  templates = [],
  lastEdited,
  canEdit,
  unknown,
  children,
}: {
  tab: SettingsTabKey;
  settings: Settings;
  templates?: MessageTemplate[];
  lastEdited: string | null;
  canEdit: boolean;
  /** `group.key` names this tab uses that the backend schema doesn't list. */
  unknown: string[];
  children: ReactNode;
}) {
  const router = useRouter();
  const saved = useMemo(() => initialDraft(settings), [settings]);
  const [draft, setDraft] = useState(saved);
  const [channels, setChannels] = useState<Record<string, string[]>>({});
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const groupChanges = (Object.keys(draft) as SettingsGroupName[])
    .map((g) => [g, changedKeys(saved[g], draft[g])] as const)
    .filter(([, c]) => Object.keys(c).length > 0);
  const templateChanges = templates.filter((t) => channels[t.id] && channels[t.id]?.join() !== channelsOf(t.channels).join());
  const dirty = groupChanges.length > 0 || templateChanges.length > 0;

  const ctx: Ctx = {
    get: <T,>(group: SettingsGroupName, key: string) => (draft[group]?.[key] ?? settingKey(group, key)?.default) as T,
    set: (group, key, value) => setDraft((d) => ({ ...d, [group]: { ...d[group], [key]: value } })),
    canEdit,
    templateChannels: (t) => channels[t.id] ?? channelsOf(t.channels),
    setTemplateChannels: (id, list) => setChannels((c) => ({ ...c, [id]: list })),
  };

  function discard() {
    setDraft(saved);
    setChannels({});
    setError(null);
  }

  function save() {
    setError(null);
    startTransition(async () => {
      for (const [group, changes] of groupChanges) {
        const res = await updateSettings(group, changes);
        if (!res.ok) {
          const field = Object.entries(res.error.fieldErrors ?? {})[0];
          setError(field ? `${field[0].replace(/_/g, " ")}: ${field[1]?.[0] ?? res.error.detail}` : res.error.detail);
          return;
        }
      }
      for (const t of templateChanges) {
        const res = await saveTemplate(
          { key: t.key, name: t.name, trigger_event: t.trigger_event, channels: channels[t.id] ?? [], state: t.state },
          t.id,
        );
        if (!res.ok) {
          setError(`${t.key}: ${res.error.detail}`);
          return;
        }
      }
      toast.success("Settings saved");
      setChannels({});
      router.refresh();
    });
  }

  const label = SETTINGS_TABS.find((t) => t.value === tab)?.label ?? "Settings";

  return (
    <SettingsCtx.Provider value={ctx}>
      <section className="overflow-hidden rounded-card border border-border-card bg-surface">
        <header className="flex flex-col gap-3 px-4 pt-4 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-bold text-heading text-ink">Settings</h1>
              <p className="text-body text-secondary-text">
                {label}
                {lastEdited ? ` · last edited by ${lastEdited}` : ""}
              </p>
            </div>
            {canEdit ? (
              <div className="flex w-full gap-2 sm:w-auto">
                <Button intent="ghost" size="desktop" disabled={!dirty || pending} onClick={discard} className="flex-1 sm:flex-none">
                  Discard
                </Button>
                <Button size="desktop" loading={pending} disabled={!dirty} onClick={save} className="flex-1 sm:flex-none">
                  Save changes
                </Button>
              </div>
            ) : null}
          </div>
          <nav aria-label="Settings sections" className="hide-scrollbar -mb-px flex gap-6 overflow-x-auto">
            {SETTINGS_TABS.map((t) => (
              <Link
                key={t.value}
                href={t.value === "campaigns" ? "/ops/settings" : `/ops/settings?tab=${t.value}`}
                aria-current={t.value === tab ? "page" : undefined}
                onClick={(e) => {
                  if (dirty && t.value !== tab && !window.confirm("You have unsaved changes on this tab. Leave without saving?")) e.preventDefault();
                }}
                className={cn(
                  "whitespace-nowrap border-b-2 pb-2.5 text-body-lg",
                  t.value === tab ? "border-accent font-bold text-ink" : "border-transparent font-medium text-muted hover:text-ink",
                )}
              >
                {t.label}
              </Link>
            ))}
          </nav>
        </header>
        <div className="flex flex-col gap-4 border-border-hairline border-t bg-background-desktop p-3 sm:p-6">
          {error ? <Callout tone="error">{error}</Callout> : null}
          {dirty && !canEdit ? null : null}
          {children}
          {unknown.length > 0 ? (
            <p className="px-1 text-caption text-muted">
              Not in the backend settings schema yet (saved, but no effect until the backend reads them): {unknown.join(", ")}.
            </p>
          ) : null}
        </div>
      </section>
    </SettingsCtx.Provider>
  );
}
