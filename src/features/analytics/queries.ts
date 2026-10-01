import "server-only";

import { rawServerJson } from "@/lib/api/raw-server";

import type { FunnelReport, ReportOverview, ReportSlug } from "./types";

/**
 * Reporting reads. Not in the generated schema yet - see `lib/api/raw.ts`;
 * swap to the typed client after the next `bun run api:sync`.
 */
export function getReportOverview(window = "30d"): Promise<ReportOverview> {
  return rawServerJson<ReportOverview>("staff", "/api/v1/ops/reports/", { query: { window } });
}

/** Segment filters on a drill-down (channel, device, new vs repeat, comparison window). */
export interface ReportSegment {
  channel?: string;
  device?: string;
  buyer?: string;
  compare?: string;
}

export function getFunnelReport(slug: ReportSlug, window = "30d", segment: ReportSegment = {}): Promise<FunnelReport> {
  return rawServerJson<FunnelReport>("staff", `/api/v1/ops/reports/${slug}/`, {
    query: { window, ...segment },
  });
}
