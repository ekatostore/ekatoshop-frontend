import type { ClosesLabel, ProgressTone } from "@/features/ops-campaigns/metrics";

export type BoardTab = "all" | "live" | "moq" | "failed" | "closed";

/** One dashboard table row - flat and serializable. */
export interface BoardRow {
  id: string;
  code: string;
  title: string;
  committed: number;
  moq: number;
  progressTone: ProgressTone;
  tierLabel: string;
  tierPrice: string;
  /** Server `held_ghs`, pre-formatted as whole cedis ("340,000"). */
  held: string;
  closes: ClosesLabel;
  deadline: string;
  statusLabel: string;
  statusTone: "good" | "warn" | "bad" | "neutral";
}
