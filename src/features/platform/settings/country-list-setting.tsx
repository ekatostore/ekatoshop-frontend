"use client";

import { Lock, X } from "lucide-react";

import { Field } from "@/components/ui";
import { CountrySelect, countryName, dialCode, Flag } from "@/components/ui/country-select";

import type { SettingsGroupName } from "../types";
import { useSettings } from "./settings-shell";

/**
 * A list of countries (stored as "GH,GB,CN") shown as flag chips with an "Add a country"
 * picker. Ghana is locked on: it's the main market (and the Sailup route).
 */
export function CountryListSetting({
  group,
  k,
  label,
  hint,
  lockGhana = true,
  exclude = [],
}: {
  group: SettingsGroupName;
  k: string;
  label: string;
  hint?: string;
  /** Ghana always first and can't be removed (the SMS list). Off for lists that may be empty. */
  lockGhana?: boolean;
  /** Countries that can't be added here (e.g. ones already on the other list). */
  exclude?: string[];
}) {
  const s = useSettings();
  const codes = String(s.get<string>(group, k) ?? (lockGhana ? "GH" : ""))
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);
  const list = !lockGhana ? codes : codes.includes("GH") ? ["GH", ...codes.filter((c) => c !== "GH")] : ["GH", ...codes];
  const save = (next: string[]) => s.set(group, k, [...new Set(next)].join(","));

  return (
    <Field quiet label={label} hint={hint}>
      {() => (
        <div className="flex flex-col gap-3">
          {list.length === 0 ? <p className="text-caption text-muted">None yet.</p> : null}
          <ul className="flex flex-wrap gap-2" aria-label={label}>
            {list.map((c) => (
              <li
                key={c}
                className="inline-flex items-center gap-2 rounded-full border border-border-card bg-surface py-1 pr-1.5 pl-2.5 text-body text-ink"
              >
                <Flag code={c} />
                <span>{countryName(c)}</span>
                <span className="font-mono text-caption text-muted">{dialCode(c)}</span>
                {c === "GH" && lockGhana ? (
                  <span title="Ghana is always on" className="grid size-6 place-items-center text-muted">
                    <Lock className="size-3.5" aria-label="Always on" />
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!s.canEdit}
                    onClick={() => save(list.filter((x) => x !== c))}
                    aria-label={`Remove ${countryName(c)}`}
                    className="grid size-6 place-items-center rounded-full text-muted hover:bg-background-modal hover:text-ink disabled:opacity-50"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {s.canEdit ? (
            <div className="max-w-sm">
              <CountrySelect
                showDial
                clearable={false}
                value=""
                placeholder="Add a country…"
                ariaLabel="Add a country"
                options={undefined}
                onChange={(code) => code && !list.includes(code) && !exclude.includes(code) && save([...list, code])}
              />
            </div>
          ) : null}
        </div>
      )}
    </Field>
  );
}
