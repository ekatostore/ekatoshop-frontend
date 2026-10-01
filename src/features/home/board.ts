import type { LadderTier } from "./ladder";

/** Line illustrations drawn in components/glyphs.tsx. */
export type GlyphName = "laptop" | "ac" | "freezer" | "solar" | "chair" | "microwave";

/** One row of the hero's product preview (example data, labelled as such in the UI). */
export interface BoardRow {
  id: string;
  name: string;
  spec: string;
  category: string;
  glyph: GlyphName;
  shopPrice: number;
  committed: number;
  target: number;
  closesInHours: number;
  tiers: LadderTier[];
}

export type BoardStatus = "met" | "near" | "filling";
export type BoardTab = "all" | "near" | "closing";

export const STATUS_LABEL: Record<BoardStatus, string> = { met: "Target met", near: "Near target", filling: "Filling" };
export const TABS: Array<{ key: BoardTab; label: string }> = [
  { key: "all", label: "All" },
  { key: "near", label: "Near target" },
  { key: "closing", label: "Closing soon" },
];

export function rowStatus(r: Pick<BoardRow, "committed" | "target">): BoardStatus {
  if (r.committed >= r.target) return "met";
  return r.committed / Math.max(1, r.target) >= 0.8 ? "near" : "filling";
}

export function filterRows(rows: BoardRow[], tab: BoardTab): BoardRow[] {
  if (tab === "near") return rows.filter((r) => rowStatus(r) === "near");
  if (tab === "closing") return rows.filter((r) => r.closesInHours < 24).sort((a, b) => a.closesInHours - b.closesInHours);
  return rows;
}

/** "9h", "2d". */
export const closesLabel = (hours: number) => (hours < 24 ? `${Math.max(1, Math.round(hours))}h` : `${Math.round(hours / 24)}d`);
