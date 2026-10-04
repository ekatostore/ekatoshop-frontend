import Link from "next/link";

import { LinkArrow } from "@/components/ui/link-arrow";
import { Callout, PageLinks, PagePanel } from "@/components/ui";
import { guardArea } from "@/features/ops/guard";
import { SYSTEM_ACTOR } from "@/features/platform/audit-format";
import { AuditPanel } from "@/features/platform/components/audit-panel";
import { AuditToolbar } from "@/features/platform/components/audit-toolbar";
import { listAuditActors, listAuditPage } from "@/features/platform/queries";
import type { AuditQuery } from "@/features/platform/types";

export const metadata = { title: "Audit log" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;
const BASE = "/ops/settings/audit";
/** URL keys this page owns (search box is `q`, the API calls it `search`). */
const KEYS = ["q", "actor", "action", "target_type"] as const;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function errorMessage(status: number | null, actor: string | undefined, page: number): string {
  if (status === 404 && page > 1) return "That page is past the end of the log.";
  if (actor === SYSTEM_ACTOR && status === 400) {
    return "The server can’t filter by System yet. Choose a person, or All.";
  }
  if (status === 403) return "You don’t have access to the audit log.";
  return "The audit log didn’t load. Refresh to try again.";
}

/**
 * /ops/settings/audit - every money, campaign and admin action (design:
 * "Audit log · Actor: All ▾ · Export"). Filters and page live in the URL.
 * Needs settings_admin view, same as the API.
 */
export default async function AuditLogPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await guardArea("settings_admin");
  const sp = await searchParams;

  const pageParam = Number.parseInt(first(sp.page) ?? "1", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
  const actor = first(sp.actor) || undefined;
  const query: AuditQuery = {
    page,
    search: first(sp.q)?.trim() || undefined,
    actor,
    action: first(sp.action) || undefined,
    target_type: first(sp.target_type) || undefined,
  };
  const filtered = Boolean(query.search || query.actor || query.action || query.target_type);

  const [result, actors] = await Promise.all([listAuditPage(query), listAuditActors().catch(() => [])]);

  const hrefFor = (p: number) => {
    const q = new URLSearchParams();
    for (const key of KEYS) {
      const value = first(sp[key]);
      if (value) q.set(key, value);
    }
    if (p > 1) q.set("page", String(p));
    const qs = q.toString();
    return qs ? `${BASE}?${qs}` : BASE;
  };

  return (
    <div className="flex flex-col gap-3">
      <Link href="/ops/settings" className="px-1 text-caption text-secondary-text hover:text-ink">
        <LinkArrow back />Settings
      </Link>
      <PagePanel
        title="Audit log"
        description="Every money and campaign action, immutable"
        actions={<AuditToolbar actors={actors} />}
      >
        {result.ok ? (
          <>
            <AuditPanel rows={result.data.results} filtered={filtered} clearHref={BASE} />
            {result.data.count > PAGE_SIZE ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-caption text-secondary-text tabular-nums">
                  {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, result.data.count)} of {result.data.count.toLocaleString("en-GH")}
                </p>
                <PageLinks page={page} totalPages={Math.ceil(result.data.count / PAGE_SIZE)} hrefFor={hrefFor} />
              </div>
            ) : null}
          </>
        ) : (
          <Callout tone="error">
            {errorMessage(result.status, actor, page)}{" "}
            {page > 1 || filtered ? (
              <Link href={BASE} className="font-semibold underline">
                Back to the latest entries
              </Link>
            ) : null}
          </Callout>
        )}
      </PagePanel>
    </div>
  );
}
