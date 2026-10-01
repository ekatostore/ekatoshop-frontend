"use client";

import type { ReactNode } from "react";

import { AdornedInput, Field, Select, ToggleRow } from "@/components/ui";
import { cn } from "@/lib/cn";

import type { SettingsGroupName } from "../types";
import { settingKey } from "./keys";
import { useSettings } from "./settings-shell";

/** White card with a bold title - every settings section. */
export function SettingsCard({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col gap-4 rounded-card border border-border-card bg-surface p-4 sm:p-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-bold text-title text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Grid({ cols = 3, children }: { cols?: 2 | 3; children: ReactNode }) {
  return <div className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2", cols === 3 && "lg:grid-cols-3")}>{children}</div>;
}

/** Number bound to a setting, shown with its unit: "14 days", "₵ 950 per container", "+2.0%". */
export function NumberSetting({
  group,
  k,
  label,
  prefix,
  suffix,
  hint,
  decimals,
}: {
  group: SettingsGroupName;
  k: string;
  label: string;
  prefix?: string;
  suffix?: string;
  hint?: string;
  decimals?: number;
}) {
  const s = useSettings();
  const value = s.get<number>(group, k);
  const def = settingKey(group, k);
  const shown = typeof value === "number" && decimals !== undefined ? value.toFixed(decimals) : String(value ?? "");
  return (
    <Field quiet label={label} hint={hint}>
      {(f) => (
        <AdornedInput
          {...f}
          inputMode="decimal"
          prefix={prefix}
          suffix={suffix}
          disabled={!s.canEdit}
          defaultValue={shown}
          key={shown}
          onBlur={(e) => {
            const raw = e.target.value.replace(/[^\d.\-]/g, "");
            const n = def?.type === "int" ? Number.parseInt(raw, 10) : Number(raw);
            if (Number.isFinite(n)) s.set(group, k, n);
            else e.target.value = shown;
          }}
        />
      )}
    </Field>
  );
}

export function TextSetting({ group, k, label, hint, mono = true, placeholder }: { group: SettingsGroupName; k: string; label: string; hint?: string; mono?: boolean; placeholder?: string }) {
  const s = useSettings();
  return (
    <Field quiet label={label} hint={hint}>
      {(f) => (
        <AdornedInput
          {...f}
          mono={mono}
          disabled={!s.canEdit}
          placeholder={placeholder}
          value={String(s.get(group, k) ?? "")}
          onChange={(e) => s.set(group, k, e.target.value)}
        />
      )}
    </Field>
  );
}

export function ChoiceSetting({ group, k, label, hint }: { group: SettingsGroupName; k: string; label: string; hint?: string }) {
  const s = useSettings();
  const def = settingKey(group, k);
  const value = String(s.get(group, k) ?? "");
  const choices = def?.choices ?? [];
  const list = choices.some((c) => c.value === value) || !value ? choices : [{ value, label: value.replace(/_/g, " ") }, ...choices];
  return (
    <Field quiet label={label} hint={hint}>
      {(f) => (
        <Select {...f} value={value} disabled={!s.canEdit} onChange={(e) => s.set(group, k, e.target.value)}>
          {list.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

export function ToggleSetting({ group, k, title, hint }: { group: SettingsGroupName; k: string; title: ReactNode; hint?: ReactNode }) {
  const s = useSettings();
  return (
    <ToggleRow
      checked={Boolean(s.get(group, k))}
      onCheckedChange={(v) => s.set(group, k, v)}
      disabled={!s.canEdit}
      title={title}
      hint={hint}
    />
  );
}
