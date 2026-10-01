import { ExternalLink } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Card, CardBody, CardHeader, DataList, type DataRow, Pill } from "@/components/ui";
import type { Supplier } from "@/features/catalog/types";
import { OpsPageBar, PageBarTitle } from "@/features/ops/components/page-bar";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format/date";
import { formatGhs, formatProgress, formatWhole } from "@/lib/format/money";

import { agoLabel, toDetailStats } from "../detail";
import { campaignStatusMeta } from "../format";
import { isLiveish, progressTone, shortCode } from "../metrics";
import type { CampaignAdmin, CampaignStats } from "../types";
import { CommitmentsChart } from "./commitments-chart";
import { ImageEditor } from "./image-editor";
import {
  CampaignDangerZone,
  CampaignHeaderActions,
  CampaignMobileActions,
  PublishChecklist,
} from "./lifecycle-actions";
import { LiveCountdown } from "./live-countdown";
import { SegmentedBar } from "./segmented-bar";
import { TierEditor } from "./tier-editor";

function Panel({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn("rounded-card border border-border-card bg-surface p-4 sm:p-4.5", className)}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-body font-semibold text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Figure({
  label,
  value,
  className,
}: {
  label: string;
  value: ReactNode;
  className?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-caption text-secondary-text">{label}</span>
      <span
        className={cn(
          "truncate font-mono text-title-lg lg:text-[17px] leading-6 font-semibold text-ink tabular-nums",
          className,
        )}
      >
        {value}
      </span>
    </div>
  );
}

export interface CampaignDetailViewProps {
  campaign: CampaignAdmin;
  /** GET campaigns/{id}/stats/; null if it failed to load (figures show "-"). */
  stats: CampaignStats | null;
  supplier: Supplier | null;
  fxExists: boolean;
  canEdit: boolean;
  canApprove: boolean;
  /** campaigns:approve or messaging:create - the nudge endpoint's gate. */
  canNudge: boolean;
  /** Links through to the orders list only make sense with orders access. */
  canSeeOrders: boolean;
  canMoney: boolean;
  now?: Date;
}

/**
 * Campaign detail - live monitor on top (units vs MOQ, countdown, per-day
 * chart, tier split, latest commitments, supplier - all from the stats
 * endpoint), management below
 * (tiers, images, details, end-of-life actions). Pure view: the route fetches.
 */
export function CampaignDetailView({
  campaign,
  stats: rawStats,
  supplier,
  fxExists,
  canEdit,
  canApprove,
  canNudge,
  canSeeOrders,
  canMoney,
  now: nowProp,
}: CampaignDetailViewProps) {
  const now = nowProp ?? new Date();
  const stats = rawStats ? toDetailStats(campaign, rawStats, now) : null;
  const meta = campaignStatusMeta(campaign.status);
  const live = isLiveish(campaign.status);
  const tone = progressTone(campaign);
  const code = shortCode(campaign.code);
  const pct = Math.round(campaign.progress * 100);

  const badgeLabel = live ? `${meta.label} · ${pct}% of MOQ` : meta.label;
  const dash = "-";
  const unavailable = "Couldn't load live figures. Reload to try again.";

  const facts: DataRow[] = [
    {
      label: "Product",
      value: [campaign.product_title, campaign.product_sku].filter(Boolean).join(" · ") || dash,
    },
    { label: "Category", value: campaign.category_name || dash },
    { label: "Deadline", value: formatDateTime(campaign.deadline) },
    ...(campaign.original_deadline && campaign.extensions_used > 0
      ? [
          {
            label: "Original deadline",
            value: `${formatDateTime(campaign.original_deadline)} · extended ${campaign.extensions_used}×`,
          },
        ]
      : []),
    { label: "Per-buyer cap", value: campaign.per_buyer_cap ?? "No limit" },
    { label: "Keep selling after MOQ", value: campaign.keep_selling_after_moq ? "Yes" : "No" },
    { label: "Landed cost (CNY)", value: campaign.landed_cost_cny ?? dash },
    ...(campaign.share_url
      ? [
          {
            label: "Customer link",
            value: (
              <a
                href={campaign.share_url}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-accent hover:underline"
              >
                {campaign.share_url.replace(/^https?:\/\//, "")}
              </a>
            ),
          },
        ]
      : []),
    {
      label: "Published",
      value: campaign.published_at ? formatDateTime(campaign.published_at) : "Not published",
    },
  ];

  const lead =
    supplier?.lead_time_min != null && supplier.lead_time_max != null
      ? `lead ${supplier.lead_time_min}–${supplier.lead_time_max}d`
      : null;

  return (
    <div className="flex flex-col gap-3.5">
      <OpsPageBar
        compactSearch
        title={
          <PageBarTitle
            crumbs={
              <>
                <Link href="/ops/campaigns" className="hover:text-ink hover:underline">
                  Campaigns
                </Link>
                <span className="mx-1">/</span>#{code}
              </>
            }
            title={campaign.title}
            badge={
              <Pill tone={meta.tone} className="rounded-input-sm px-1.5 font-semibold">
                {badgeLabel}
              </Pill>
            }
          />
        }
        actions={
          <CampaignHeaderActions
            campaign={campaign}
            participants={campaign.participants_count}
            canApprove={canApprove}
            canNudge={canNudge}
            canEdit={canEdit}
            fxMissing={!fxExists}
          />
        }
      />

      {/* Status visible on phones, where the bar hides the badge */}
      <div className="flex items-center justify-between gap-2 sm:hidden">
        <Pill tone={meta.tone} className="rounded-input-sm px-1.5 font-semibold">
          {badgeLabel}
        </Pill>
      </div>
      <CampaignMobileActions campaign={campaign} canEdit={canEdit} />
      <PublishChecklist campaign={campaign} fxMissing={!fxExists} />

      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_270px] xl:grid-cols-[minmax(0,1fr)_290px]">
        {/* ── Left: progress + chart ── */}
        <div className="flex min-w-0 flex-col gap-3.5">
          <section className="rounded-card border border-border-card bg-surface p-4 sm:p-4.5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-caption text-secondary-text">Units committed</p>
                <p className="mt-1 font-mono tabular-nums">
                  <span className="text-[34px] leading-10 font-bold text-ink sm:text-[40px]">
                    {campaign.committed_units}
                  </span>
                  <span className="ml-2 text-title-lg text-secondary-text">
                    / {campaign.moq_target} MOQ
                  </span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-caption text-secondary-text">
                  {live ? "Time remaining" : "Closed"}
                </p>
                {live ? (
                  <LiveCountdown
                    deadline={campaign.deadline}
                    serverNow={now.toISOString()}
                    className="mt-1 block text-[26px] leading-10 font-semibold text-signal-urgent sm:text-[32px]"
                  />
                ) : (
                  <p className="mt-1 font-mono text-title-lg text-secondary-text">
                    {formatDateTime(campaign.deadline)}
                  </p>
                )}
              </div>
            </div>
            <SegmentedBar
              value={campaign.committed_units}
              max={campaign.moq_target}
              tone={tone}
              size="lg"
              className="mt-3"
              label={`${campaign.committed_units} of ${campaign.moq_target} units committed (${formatProgress(campaign.progress)})`}
            />
            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border-hairline pt-4 sm:grid-cols-4">
              <Figure
                label="Participants"
                value={stats ? stats.participants : campaign.participants_count}
              />
              <Figure label="Avg units / buyer" value={stats?.avgUnits ?? dash} />
              <Figure
                label={campaign.status === "failed" ? "Still to refund" : "Funds held"}
                value={`₵ ${formatWhole(stats?.heldGhs ?? campaign.held_ghs)}`}
                className={campaign.status === "failed" ? "text-signal-bad" : undefined}
              />
              <Figure
                label="Projected at close"
                value={stats?.projectedAtClose != null ? `${stats.projectedAtClose} units` : dash}
                className={
                  stats?.projectedAtClose == null
                    ? undefined
                    : stats.projectedAtClose >= campaign.moq_target
                      ? "text-signal-good"
                      : "text-signal-warn"
                }
              />
            </div>
          </section>

          <Panel
            title="Commitments per day"
            action={
              <span className="font-mono text-[10.5px] text-secondary-text">14-day window</span>
            }
          >
            {!stats ? (
              <p className="text-body text-secondary-text">{unavailable}</p>
            ) : (
              <CommitmentsChart days={stats.days} window={stats.window} />
            )}
          </Panel>
        </div>

        {/* ── Right rail ── */}
        <div className="grid min-w-0 content-start gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
          <Panel title="Tier distribution">
            {!stats ? (
              <p className="text-body text-secondary-text">{unavailable}</p>
            ) : stats.tiers.length === 0 ? (
              <p className="text-body text-secondary-text">No tiers yet.</p>
            ) : (
              <ul className="flex flex-col">
                {stats.tiers.map((t) => (
                  <li
                    key={t.key}
                    className={cn(
                      "flex items-center justify-between gap-3 border-b border-border-hairline py-2 text-caption",
                      t.state === "now"
                        ? "text-signal-good"
                        : t.state === "future"
                          ? "text-muted"
                          : "text-ink",
                    )}
                  >
                    <span>
                      {t.label} · {formatWhole(t.price)}
                      {t.state === "now" ? " (now)" : ""}
                    </span>
                    <span className="font-mono font-medium tabular-nums">
                      {t.units > 0 ? `${t.units} units` : dash}
                    </span>
                  </li>
                ))}
                <li className="flex items-center justify-between gap-3 pt-2.5 text-caption font-semibold text-ink">
                  <span>Blended margin</span>
                  <span className="font-mono tabular-nums">
                    {stats.blendedMarginPct !== null ? `${stats.blendedMarginPct}%` : dash}
                  </span>
                </li>
              </ul>
            )}
          </Panel>

          <Panel title="Latest commitments">
            {!stats || stats.latest.length === 0 ? (
              <p className="text-body text-secondary-text">
                {stats ? "No commitments yet." : unavailable}
              </p>
            ) : (
              <>
                <ul className="flex flex-col">
                  {stats.latest.map((c, i) => (
                    <li
                      key={c.key}
                      className="flex items-center justify-between gap-3 border-b border-border-hairline py-2 text-caption last:border-0"
                    >
                      <span className="truncate text-ink">
                        {c.name} · {c.units}u
                      </span>
                      <span className="shrink-0 font-mono text-secondary-text">
                        {agoLabel(c.at, now, i === 0)}
                      </span>
                    </li>
                  ))}
                </ul>
                {canSeeOrders ? (
                  <Link
                    href={`/ops/campaigns/${campaign.id}/participants`}
                    className="mt-2 inline-block text-caption font-semibold text-accent hover:underline"
                  >
                    View all participants
                  </Link>
                ) : null}
              </>
            )}
          </Panel>

          <Panel title="Supplier" className="sm:col-span-2 lg:col-span-1">
            <div className="flex flex-col gap-1 text-caption text-secondary-text">
              <p className="text-ink">{campaign.supplier_name || supplier?.company_name || dash}</p>
              {supplier?.min_order_qty || lead ? (
                <p>
                  {[supplier?.min_order_qty ? `MOQ ${supplier.min_order_qty}` : null, lead]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : null}
              <p>
                Landed{" "}
                {campaign.landed_cost_ghs
                  ? `${formatGhs(campaign.landed_cost_ghs, { decimals: false })} / unit`
                  : "cost not set"}
              </p>
              {campaign.supplier_product_url ? (
                <a
                  href={campaign.supplier_product_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                >
                  Open supplier listing <ExternalLink className="size-3" aria-hidden />
                </a>
              ) : null}
            </div>
          </Panel>
        </div>
      </div>

      {/* ── Management ── */}
      <div className="mt-2 grid gap-3.5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Price tiers" />
          <CardBody>
            <TierEditor
              campaignId={campaign.id}
              tiers={campaign.tiers}
              locked={campaign.tiers_locked}
              canEdit={canEdit}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Details" />
          <CardBody>
            {campaign.description ? (
              <p className="mb-3 text-body whitespace-pre-line text-secondary-text">
                {campaign.description}
              </p>
            ) : null}
            <DataList rows={facts} />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Images" />
        <CardBody>
          <ImageEditor campaignId={campaign.id} images={campaign.images} canEdit={canEdit} />
        </CardBody>
      </Card>

      <CampaignDangerZone campaign={campaign} canEdit={canEdit} canMoney={canMoney} />
    </div>
  );
}
