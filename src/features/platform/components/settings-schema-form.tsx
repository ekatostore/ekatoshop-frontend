"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Card, CardBody, CardHeader, Field, Input, Select, Switch } from "@/components/ui";

import { updateSettings } from "../actions";
import type { SettingFieldSchema, SettingGroupSchema, SettingsGroupName } from "../types";

type Values = Record<string, unknown>;

function initial(group: SettingGroupSchema): Values {
  const v: Values = {};
  for (const f of group.fields) v[f.key] = f.value ?? f.default;
  return v;
}

function coerce(field: SettingFieldSchema, raw: unknown): unknown {
  if (field.type === "boolean") return Boolean(raw);
  if (field.type === "integer") return raw === "" || raw == null ? null : Number.parseInt(String(raw), 10);
  if (field.type === "number") return raw === "" || raw == null ? null : Number.parseFloat(String(raw));
  return raw ?? "";
}

function GroupForm({ group, canEdit }: { group: SettingGroupSchema; canEdit: boolean }) {
  const [values, setValues] = useState<Values>(() => initial(group));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function set(key: string, value: unknown) {
    setValues((cur) => ({ ...cur, [key]: value }));
  }

  function save() {
    setError(null);
    const payload: Values = {};
    for (const f of group.fields) payload[f.key] = coerce(f, values[f.key]);
    startTransition(async () => {
      const res = await updateSettings(group.group as SettingsGroupName, payload);
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      toast.success(`${group.label} settings saved`);
    });
  }

  return (
    // Anchor per group (e.g. #settings-company, linked from the settings menu).
    <div id={`settings-${group.group}`} className="scroll-mt-24">
    <Card>
      <CardHeader title={group.label} action={canEdit ? <Button size="desktop" loading={pending} onClick={save}>Save</Button> : undefined} />
      <CardBody className="flex flex-col gap-4">
        {error ? <Callout tone="error">{error}</Callout> : null}
        {group.fields.map((f) => {
          if (f.type === "boolean") {
            return (
              <div key={f.key} className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-body text-ink">{f.label}</p>
                  {f.help ? <p className="text-caption text-secondary-text">{f.help}</p> : null}
                </div>
                <Switch checked={Boolean(values[f.key])} onCheckedChange={(checked) => set(f.key, checked)} disabled={!canEdit} />
              </div>
            );
          }
          return (
            <Field key={f.key} label={f.unit ? `${f.label} (${f.unit})` : f.label} hint={f.help}>
              {(field) =>
                f.type === "choice" ? (
                  <Select {...field} value={String(values[f.key] ?? "")} onChange={(e) => set(f.key, e.target.value)} disabled={!canEdit}>
                    {(f.choices ?? []).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </Select>
                ) : (
                  <Input
                    {...field}
                    value={String(values[f.key] ?? "")}
                    onChange={(e) => set(f.key, e.target.value)}
                    disabled={!canEdit}
                    inputMode={f.type === "string" ? undefined : "decimal"}
                    {...(f.min != null ? { min: f.min } : {})}
                    {...(f.max != null ? { max: f.max } : {})}
                    {...(f.step != null ? { step: f.step } : {})}
                    type={f.type === "string" ? "text" : "number"}
                  />
                )
              }
            </Field>
          );
        })}
      </CardBody>
    </Card>
    </div>
  );
}

/** Renders each settings group as real form controls from the typed schema, and
 *  saves via the same PUT /settings/<group>/ (partial merge). */
export function SettingsSchemaForm({ groups, canEdit }: { groups: SettingGroupSchema[]; canEdit: boolean }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {groups.map((g) => (
        <GroupForm key={g.group} group={g} canEdit={canEdit} />
      ))}
    </div>
  );
}
