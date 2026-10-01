"use client";

import { Plus, Rocket, Unlink } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button, Callout, Checkbox, Select } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";

import { linkDemandCampaign, mergeDemand, setDemandStatus } from "../actions";
import { STATUS_CHOICES, type DemandGroup, type DemandRow, type DemandStatus } from "../types";

type Linkable = { id: string; code: string; title: string; status: string };

/** Decision panel: status, campaign link, start a campaign, merge duplicates. */
export function DemandActions({ group, campaigns, similar, canEdit }: { group: DemandGroup; campaigns: Linkable[]; similar: DemandRow[]; canEdit: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [pick, setPick] = useState("");
  const [merge, setMerge] = useState<string[]>([]);

  const act = (fn: () => Promise<{ ok: boolean; error?: { detail: string } }>) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) return setError(r.error?.detail ?? "That didn’t work. Try again.");
      setPick("");
      setMerge([]);
      router.refresh();
    });

  if (!canEdit) {
    return <Callout tone="info">You can view requests, but changing them needs edit access to Campaigns.</Callout>;
  }

  return (
    <div className="flex flex-col gap-3.5">
      {error ? <Callout tone="error">{error}</Callout> : null}

      <section className="rounded-card border border-border-card bg-surface p-4">
        <h2 className="font-semibold text-title text-ink">Decision</h2>
        <p className="mt-0.5 mb-3 text-caption text-secondary-text">Buyers see this on their request.</p>
        {group.status === "seeded" ? (
          <p className="text-body text-ink">Campaign open - buyers see “Group buy open”. Unlink the campaign to change the status.</p>
        ) : (
          <Select
            aria-label="Request status"
            value={group.status}
            disabled={pending}
            onChange={(e) => act(() => setDemandStatus(group.id, e.target.value as Exclude<DemandStatus, "seeded">))}
          >
            {STATUS_CHOICES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        )}
      </section>

      <section className="rounded-card border border-border-card bg-surface p-4">
        <h2 className="font-semibold text-title text-ink">Campaign</h2>
        {group.campaign ? (
          <div className="mt-2 flex flex-col gap-3">
            <Link href={`/ops/campaigns/${group.campaign.id}`} className="rounded-box bg-background-modal px-3 py-2.5 hover:underline">
              <span className="block font-mono text-caption text-secondary-text">{group.campaign.code}</span>
              <span className="block font-semibold text-body text-ink">{group.campaign.title}</span>
            </Link>
            <Button intent="outline" size="desktop" loading={pending} onClick={() => act(() => linkDemandCampaign(group.id, null))}>
              <Unlink className="size-4" aria-hidden /> Unlink
            </Button>
          </div>
        ) : (
          <div className="mt-2 flex flex-col gap-2.5">
            <Link
              href={`/ops/campaigns/new?request=${group.id}`}
              className={buttonVariants({ intent: "primary", size: "desktop", className: "w-full" })}
            >
              <Rocket className="size-4" aria-hidden /> Start a campaign from this
            </Link>
            <p className="text-center text-caption text-muted">or link one that already exists</p>
            <Select aria-label="Campaign to link" value={pick} placeholder="Choose a campaign…" onChange={(e) => setPick(e.target.value)} disabled={pending || !campaigns.length}>
              <option value="" disabled>
                {campaigns.length ? "Choose a campaign…" : "No draft or live campaigns"}
              </option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title} ({c.status})
                </option>
              ))}
            </Select>
            <Button intent="ghost" size="desktop" disabled={!pick} loading={pending} onClick={() => act(() => linkDemandCampaign(group.id, pick))}>
              Link campaign
            </Button>
            <p className="text-caption text-muted">Everyone who asked is told when the linked campaign is live.</p>
          </div>
        )}
      </section>

      <section className="rounded-card border border-border-card bg-surface p-4">
        <h2 className="font-semibold text-title text-ink">Looks similar</h2>
        <p className="mt-0.5 mb-3 text-caption text-secondary-text">Merge requests for the same product so they count together.</p>
        {similar.length ? (
          <div className="flex flex-col gap-2">
            {similar.map((s) => (
              <Checkbox key={s.id} checked={merge.includes(s.id)} onChange={(e) => setMerge((m) => (e.target.checked ? [...m, s.id] : m.filter((x) => x !== s.id)))}>
                <span className="text-body text-ink">{s.product_text}</span>{" "}
                <span className="font-mono text-caption text-secondary-text">· {s.people} asking</span>
              </Checkbox>
            ))}
            <Button intent="secondary" size="desktop" className="mt-1" disabled={!merge.length} loading={pending} onClick={() => act(() => mergeDemand(group.id, merge))}>
              <Plus className="size-4" aria-hidden /> Merge {merge.length || ""} into this request
            </Button>
          </div>
        ) : (
          <p className="text-body text-muted">Nothing similar right now.</p>
        )}
      </section>
    </div>
  );
}
