"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Card, CardBody, CardHeader, Textarea } from "@/components/ui";

import { updateSettings } from "../actions";
import type { Settings, SettingsGroupName } from "../types";

const GROUPS: { key: SettingsGroupName; label: string }[] = [
  { key: "campaign", label: "Campaign" },
  { key: "refund", label: "Refund" },
  { key: "money", label: "Money" },
  { key: "tax", label: "Tax" },
  { key: "notifications", label: "Notifications" },
];

function GroupEditor({ group, label, value, canEdit }: { group: SettingsGroupName; label: string; value: Record<string, unknown>; canEdit: boolean }) {
  const [text, setText] = useState(JSON.stringify(value ?? {}, null, 2));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    setError(null);
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      setError("Must be valid JSON.");
      return;
    }
    startTransition(async () => {
      const res = await updateSettings(group, parsed);
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      setText(JSON.stringify(res.data.payload, null, 2));
      toast.success(`${label} settings saved`);
    });
  }

  return (
    <Card>
      <CardHeader title={label} action={canEdit ? <Button size="desktop" loading={pending} onClick={save}>Save</Button> : undefined} />
      <CardBody className="flex flex-col gap-2">
        {error ? <Callout tone="error">{error}</Callout> : null}
        <Textarea value={text} onChange={(e) => setText(e.target.value)} disabled={!canEdit} className="min-h-32 font-mono text-caption" />
        <p className="text-caption text-muted">Partial merge over defaults - only the keys you set change.</p>
      </CardBody>
    </Card>
  );
}

export function SettingsGroups({ settings, canEdit }: { settings: Settings; canEdit: boolean }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {GROUPS.map((g) => (
        <GroupEditor key={g.key} group={g.key} label={g.label} value={settings[g.key] ?? {}} canEdit={canEdit} />
      ))}
    </div>
  );
}
