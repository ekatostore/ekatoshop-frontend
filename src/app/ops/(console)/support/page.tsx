import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import Link from "next/link";

import { EmptyState, LinkTabs, PageHeader } from "@/components/ui";
import { getPublicConfig } from "@/features/auth/public-info";
import { InboxList } from "@/features/ops-support/components/inbox-list";
import { InboxToolbar } from "@/features/ops-support/components/inbox-toolbar";
import { LiveRefresh } from "@/features/ops-support/components/live-refresh";
import { INBOX_TABS, type ThreadStatus } from "@/features/ops-support/inbox";
import { listThreads } from "@/features/ops-support/queries";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "Support" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Support inbox (engagement/support/, messaging: view). */
export default async function SupportInboxPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await guardArea("messaging");
  const sp = await searchParams;
  const status = (INBOX_TABS.some((t) => t.key === first(sp.status)) ? first(sp.status) : "open") as ThreadStatus;
  const filters = { search: first(sp.search) ?? "", topic: first(sp.topic) ?? "", unread: first(sp.unread) === "1", hasRefund: first(sp.refund) === "1", mine: first(sp.mine) === "1" };
  const page = Math.max(1, Number.parseInt(first(sp.page) ?? "1", 10) || 1);

  const [data, counts, config] = await Promise.all([
    listThreads({ status, ...filters, page }),
    // Tab counts, best effort (the same filters, each status).
    Promise.all(INBOX_TABS.map((t) => (t.key === "resolved" ? Promise.resolve(null) : listThreads({ status: t.key, ...filters }).then((d) => d.count).catch(() => null)))),
    getPublicConfig(),
  ]);
  const now = new Date();
  const showMine = data.rows.some((r) => r.assignee !== undefined);

  const hrefFor = (value: string, p?: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      const val = first(v);
      if (val && k !== "status" && k !== "page") q.set(k, val);
    }
    if (value !== "open") q.set("status", value);
    if (p && p > 1) q.set("page", String(p));
    return `/ops/support${q.size ? `?${q.toString()}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Support" actions={<LiveRefresh />} />
      <LinkTabs label="Conversation status" active={status} hrefFor={(v) => hrefFor(v)} tabs={INBOX_TABS.map((t, i) => ({ value: t.key, label: t.label, count: counts[i] ?? null }))} />
      <InboxToolbar showMine={showMine} />
      {data.rows.length ? (
        <InboxList rows={data.rows} now={now} replyWithinMinutes={config.support.replyWithinMinutes} />
      ) : (
        <EmptyState
          icon={Inbox}
          title={filters.search || filters.topic || filters.unread || filters.hasRefund || filters.mine ? "Nothing matches these filters" : status === "open" ? "Inbox zero" : "Nothing here"}
          description={status === "open" ? "New customer messages land here, newest activity first." : undefined}
        />
      )}
      {page > 1 || data.next ? (
        <div className="flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={hrefFor(status, page - 1)} className="inline-flex items-center gap-1 text-body text-accent hover:underline">
              <ChevronLeft className="size-4" aria-hidden /> Previous
            </Link>
          ) : (
            <span />
          )}
          {data.next ? (
            <Link href={hrefFor(status, page + 1)} className="inline-flex items-center gap-1 text-body text-accent hover:underline">
              Next <ChevronRight className="size-4" aria-hidden />
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
