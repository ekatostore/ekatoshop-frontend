import { Search } from "lucide-react";
import Link from "next/link";

import { LinkTabs } from "@/components/ui";
import { OpsPageBar, PageBarTitle } from "@/features/ops/components/page-bar";
import { guardArea } from "@/features/ops/guard";
import { DemandList } from "@/features/ops-requests/components/demand-list";
import { demandCounts, listDemand } from "@/features/ops-requests/queries";
import { DEMAND_TABS, parseTab } from "@/features/ops-requests/types";
import { cn } from "@/lib/cn";

export const metadata = { title: "Product requests" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** What buyers are asking for, grouped by product and ranked by how many ask. */
export default async function ProductRequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await guardArea("campaigns");
  const sp = await searchParams;
  const tab = parseTab(first(sp.status));
  const q = first(sp.q)?.trim() ?? "";
  const sort = first(sp.sort) === "recent" ? "recent" : "people";
  const page = Math.max(1, Number.parseInt(first(sp.page) ?? "1", 10) || 1);
  const [counts, list] = await Promise.all([demandCounts(), listDemand({ status: tab, search: q, ordering: sort, page }).catch(() => null)]);

  const href = (over: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams();
    const next = { status: tab, q: q || undefined, sort: sort === "people" ? undefined : sort, page: undefined, ...over };
    for (const [k, v] of Object.entries(next)) if (v !== undefined && v !== "" && !(k === "status" && v === "active")) u.set(k, String(v));
    const s = u.toString();
    return s ? `/ops/campaigns/requests?${s}` : "/ops/campaigns/requests";
  };

  return (
    <div className="flex flex-col gap-3.5">
      <OpsPageBar
        title={
          <PageBarTitle
            crumbs={
              <>
                <Link href="/ops/campaigns" className="hover:text-ink hover:underline">
                  Campaigns
                </Link>
                <span className="mx-1">/</span>Requests
              </>
            }
            title="Product requests"
          />
        }
      />

      <p className="-mt-1 text-body text-secondary-text">What buyers are asking for, grouped by product. Five or more people asking is a strong signal to source it.</p>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <LinkTabs
          label="Request status"
          className="min-w-0 flex-1"
          active={tab}
          hrefFor={(s) => href({ status: s })}
          tabs={DEMAND_TABS.map((t) => ({ value: t.value, label: t.label, count: counts ? counts[t.value as keyof typeof counts] : undefined }))}
        />
        <div className="flex items-center gap-2 pb-1">
          <form action="/ops/campaigns/requests" className="relative">
            {tab !== "active" ? <input type="hidden" name="status" value={tab} /> : null}
            {sort !== "people" ? <input type="hidden" name="sort" value={sort} /> : null}
            <Search className="pointer-events-none absolute inset-y-0 left-2.5 my-auto size-3.5 text-muted" aria-hidden />
            <input
              name="q"
              defaultValue={q}
              placeholder="Search requests"
              aria-label="Search requests"
              className="h-8 w-52 rounded-input border border-border bg-surface pr-2.5 pl-8 text-body text-ink placeholder:text-muted hover:border-muted focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25"
            />
          </form>
          <nav aria-label="Sort" className="flex rounded-input border border-border bg-surface p-0.5 text-caption">
            {(["people", "recent"] as const).map((s) => (
              <Link
                key={s}
                href={href({ sort: s === "people" ? undefined : s })}
                aria-current={sort === s ? "true" : undefined}
                className={cn("rounded-[6px] px-2.5 py-1 font-medium", sort === s ? "bg-background-modal text-ink" : "text-secondary-text hover:text-ink")}
              >
                {s === "people" ? "Most asked" : "Newest"}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {list ? (
        <>
          <DemandList rows={list.results} empty={q ? `No requests match “${q}”.` : "No requests here yet."} />
          {list.previous || list.next ? (
            <div className="flex items-center justify-between text-caption text-secondary-text">
              <span>
                Page {page} · {list.count} group{list.count === 1 ? "" : "s"}
              </span>
              <span className="flex gap-3">
                {list.previous ? <Link href={href({ page: page - 1 })} className="font-medium text-accent hover:underline">Previous</Link> : null}
                {list.next ? <Link href={href({ page: page + 1 })} className="font-medium text-accent hover:underline">Next</Link> : null}
              </span>
            </div>
          ) : null}
        </>
      ) : (
        <p className="rounded-card border border-border-card bg-surface px-5 py-10 text-center text-body text-secondary-text">Requests couldn’t load. Refresh to try again.</p>
      )}
    </div>
  );
}
