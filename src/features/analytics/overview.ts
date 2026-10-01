import "server-only";

import { subDays } from "date-fns";

import { listCampaigns } from "@/features/ops-campaigns/queries";
import type { CampaignAdmin } from "@/features/ops-campaigns/types";
import { getCampaignFunnel } from "@/features/platform/queries";

import { getFunnelReport, getReportOverview } from "./queries";
import type { FunnelStep, ReportTile } from "./types";

/**
 * Analytics overview (wireframe 35). Proposed: GET ops/reports/?window=
 * returns `kpis`, `funnel`, `funnel_note`, `top_categories` and
 * `failure_reasons` directly. Until then each block is assembled and fails
 * soft on its own:
 *  - KPIs from the existing report tiles (conversion, time-to-MOQ), campaign
 *    success from platform/analytics/campaigns/;
 *  - the funnel from the conversion drill-down;
 *  - top categories from committed units on campaigns in the window.
 * Average order value and failure reasons have no source yet (gaps).
 */

export const WINDOWS = [
  { value: "30d", label: "Last 30 days", days: 30 },
  { value: "90d", label: "Last 90 days", days: 90 },
  { value: "12m", label: "Last 12 months", days: 365 },
] as const;
export type WindowKey = (typeof WINDOWS)[number]["value"];

export interface Kpi {
  label: string;
  value: string;
  sub?: string;
  subTone?: "good" | "bad" | "muted";
  tone?: "ink" | "good";
  href?: string;
}

export interface AnalyticsOverview {
  window: WindowKey;
  kpis: Kpi[];
  funnel: FunnelStep[];
  funnelNote: string | null;
  topCategories: { name: string; units: number }[];
  failureReasons: { label: string; count: number }[] | null;
}

interface ApiOverview {
  window: string;
  tiles: ReportTile[];
  kpis?: Kpi[];
  funnel?: FunnelStep[];
  funnel_note?: string;
  top_categories?: { name: string; units: number }[];
  failure_reasons?: { label: string; count: number }[];
}

function tileKpi(tile: ReportTile | undefined, label: string, href: string): Kpi | null {
  if (!tile) return null;
  const up = tile.delta?.trim().startsWith("+") || tile.delta?.trim().startsWith("▲");
  const arrow = tile.delta ? `${up ? "▲" : "▼"} ${tile.delta.replace(/^[+\-▲▼−]\s*/, "")}` : undefined;
  return {
    label,
    value: tile.value,
    sub: [arrow, tile.note].filter(Boolean).join(" ") || undefined,
    subTone: tile.deltaGood === undefined ? "muted" : tile.deltaGood ? "good" : "bad",
    href,
  };
}

async function windowCampaigns(days: number): Promise<CampaignAdmin[]> {
  const since = subDays(new Date(), days).getTime();
  const rows: CampaignAdmin[] = [];
  for (let page = 1; page <= 4; page += 1) {
    const data = await listCampaigns({ status__in: ["live", "closing", "target_met", "failed"], ordering: "-deadline", page });
    rows.push(...data.results.filter((c) => new Date(c.published_at ?? c.deadline).getTime() >= since));
    const last = data.results[data.results.length - 1];
    if (!data.next || (last && new Date(last.deadline).getTime() < since)) break;
  }
  return rows;
}

export async function getAnalyticsOverview(raw: string | undefined): Promise<AnalyticsOverview> {
  const w = WINDOWS.find((x) => x.value === raw) ?? WINDOWS[1];
  const window = w.value as WindowKey;
  const api = (await getReportOverview(window).catch(() => null)) as ApiOverview | null;

  if (api?.kpis && api.funnel && api.top_categories) {
    return {
      window,
      kpis: api.kpis,
      funnel: api.funnel,
      funnelNote: api.funnel_note ?? null,
      topCategories: api.top_categories,
      failureReasons: api.failure_reasons ?? null,
    };
  }

  const [conversion, platform, campaigns] = await Promise.all([
    getFunnelReport("conversion", window).catch(() => null),
    getCampaignFunnel().catch(() => null),
    windowCampaigns(w.days).catch(() => [] as CampaignAdmin[]),
  ]);
  const tile = (slug: ReportTile["slug"]) => api?.tiles.find((t) => t.slug === slug);

  const reached = platform?.by_status?.target_met ?? campaigns.filter((c) => c.status === "target_met").length;
  const failed = platform?.by_status?.failed ?? campaigns.filter((c) => c.status === "failed").length;
  const decided = reached + failed;
  const successRate = platform?.success_rate ?? (decided ? reached / decided : null);

  const kpis: Kpi[] = [
    tileKpi(tile("conversion"), "View → join conversion", "/ops/analytics/conversion") ?? {
      label: "View → join conversion",
      value: conversion?.steps.length ? `${((conversion.steps[conversion.steps.length - 1]?.share ?? 0) * 100).toFixed(1)}%` : "-",
      href: "/ops/analytics/conversion",
    },
    tileKpi(tile("time-to-moq"), "Median time to MOQ", "/ops/analytics/time-to-moq") ?? { label: "Median time to MOQ", value: "-", href: "/ops/analytics/time-to-moq" },
    {
      label: "Campaign success rate",
      value: successRate === null ? "-" : `${Math.round((successRate <= 1 ? successRate : successRate / 100) * 100)}%`,
      tone: "good",
      sub: decided ? `${reached} of ${decided} reached MOQ` : undefined,
      subTone: "muted",
      href: "/ops/analytics/campaign-success",
    },
    { label: "Avg order value", value: "-", sub: "needs the reporting endpoint", subTone: "muted" },
  ];

  const byCategory = new Map<string, number>();
  for (const c of campaigns) {
    const name = c.category_name || "Uncategorised";
    byCategory.set(name, (byCategory.get(name) ?? 0) + c.committed_units);
  }
  const topCategories = [...byCategory.entries()]
    .map(([name, units]) => ({ name, units }))
    .filter((c) => c.units > 0)
    .sort((a, b) => b.units - a.units)
    .slice(0, 5);

  const steps = conversion?.steps ?? [];
  const worst = steps.reduce<{ step: FunnelStep; i: number } | null>((acc, step, i) => (i > 0 && (step.drop ?? 0) > (acc?.step.drop ?? -1) ? { step, i } : acc), null);
  const funnelNote =
    conversion?.biggest_drop
      ? `${conversion.biggest_drop.label} ${conversion.biggest_drop.note}`.trim()
      : worst && worst.step.drop !== undefined
        ? `Biggest drop is ${steps[worst.i - 1]?.label.toLowerCase() ?? "the previous step"} → ${worst.step.label.toLowerCase()} (${Math.round(worst.step.drop * 100)}%).`
        : null;

  return { window, kpis, funnel: steps, funnelNote, topCategories, failureReasons: null };
}
