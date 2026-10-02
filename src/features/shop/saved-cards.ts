/** How a saved group buy reads on the Saved page. Plain module (tested). */
import { closesPhrase, dayMonth } from "./campaign-math";
import type { SavedCampaign, SavedCard } from "./types";

export type SavedTone = "good" | "warn" | "info" | "neutral";

export interface SavedView {
  /** Still joinable (live, closing, or target met before its deadline). */
  open: boolean;
  label: string;
  tone: SavedTone;
  /** Progress toward the target, 0-100. */
  pct: number;
  units: string;
  /** "Closes 14 Oct" / "Closes today" / "Closed 2 Oct". */
  when: string;
}

const OPEN = new Set(["live", "closing", "target_met"]);
const LABEL: Record<string, [string, SavedTone]> = {
  live: ["Live", "good"],
  closing: ["Closing soon", "warn"],
  target_met: ["Target met", "good"],
  failed: ["Didn’t reach target", "neutral"],
  cancelled: ["Cancelled", "neutral"],
  draft: ["Not open yet", "neutral"],
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function savedView(card: SavedCard | null | undefined, now: Date): SavedView {
  if (!card) return { open: false, label: "Unavailable", tone: "neutral", pct: 0, units: "", when: "" };
  const beforeDeadline = Boolean(card.deadline) && new Date(card.deadline).getTime() > now.getTime();
  const open = OPEN.has(card.status) && beforeDeadline;
  const known = LABEL[card.status];
  // Open: its own label. Not open: the reason if the status says one (failed, cancelled, draft),
  // else plain "Closed" - e.g. a "live" group buy whose deadline has passed.
  const [label, tone]: [string, SavedTone] = open
    ? (known ?? ["Live", "good"])
    : known && !OPEN.has(card.status)
      ? known
      : ["Closed", "neutral"];
  const target = Math.max(0, card.moq_target || 0);
  const pct = target > 0 ? Math.min(100, Math.round((card.committed_units / target) * 100)) : 0;
  return {
    open,
    label,
    tone,
    pct,
    units: target > 0 ? `${card.committed_units} of ${target} units` : `${card.committed_units} units`,
    when: open ? cap(closesPhrase(card.deadline, now)) : card.closed_at ? `Closed ${dayMonth(card.closed_at)}` : "Closed",
  };
}

/** Still-open first, newest saved first within each group. */
export function splitSaved(rows: SavedCampaign[], now: Date): { open: SavedCampaign[]; closed: SavedCampaign[] } {
  const byNewest = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return {
    open: byNewest.filter((r) => savedView(r.campaign_card, now).open),
    closed: byNewest.filter((r) => !savedView(r.campaign_card, now).open),
  };
}
