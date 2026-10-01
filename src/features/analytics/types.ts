/** Analytics & reporting - overview tiles plus the funnel drill-down. */

export type ReportSlug =
  | "conversion"
  | "time-to-moq"
  | "categories"
  | "campaign-success"
  | "refund-rate";

export interface ReportTile {
  slug: ReportSlug;
  label: string;
  value: string;
  /** Signed change vs the comparison window, pre-formatted (e.g. "+5.1 pt"). */
  delta?: string;
  deltaGood?: boolean;
  note?: string;
}

export interface FunnelStep {
  label: string;
  count: number;
  /** Share of the top-of-funnel count, 0–1. */
  share: number;
  /** Drop from the previous step, 0–1. */
  drop?: number;
  dropDelta?: string;
  dropWorse?: boolean;
}

export interface CampaignConversionRow {
  id: string;
  reference: string;
  title: string;
  paid: number;
  rate: number;
}

export interface FunnelReport {
  slug: ReportSlug;
  title: string;
  window: string;
  campaigns: number;
  steps: FunnelStep[];
  biggest_drop?: { label: string; note: string };
  by_campaign: CampaignConversionRow[];
}

export interface ReportOverview {
  window: string;
  tiles: ReportTile[];
}

export interface ScheduleReportInput {
  slug: ReportSlug;
  frequency: "daily" | "weekly" | "monthly";
  day?: string;
  time: string;
  recipients: string[];
  attach_pdf: boolean;
  attach_csv: boolean;
}
