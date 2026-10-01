import Link from "next/link";

import { LinkTabs, PagePanel } from "@/components/ui";
import { AlertsFeed, MarkAllReadButton } from "@/features/staff-alerts/components/alerts-feed";
import type { AlertFilter } from "@/features/staff-alerts/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notifications" };

const BASE = "/ops/notifications";
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * /ops/notifications - the bell's "View all activity". Every alert for the
 * signed-in staff member, All / Unread. No guardArea: the feed is always
 * scoped to the caller, and the console layout already requires a session.
 * The list itself is client-rendered so it shares the bell's cache.
 */
export default async function NotificationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filter: AlertFilter = first((await searchParams).filter) === "unread" ? "unread" : "all";

  return (
    <PagePanel
      title="Notifications"
      description={
        <>
          Alerts for the areas you work in.{" "}
          <Link href="/ops/account?tab=notifications" className="text-accent hover:underline">
            Choose what reaches you
          </Link>
        </>
      }
      actions={<MarkAllReadButton filter={filter} />}
    >
      <LinkTabs
        label="Show"
        active={filter}
        hrefFor={(value) => (value === "unread" ? `${BASE}?filter=unread` : BASE)}
        tabs={[
          { value: "all", label: "All" },
          { value: "unread", label: "Unread" },
        ]}
      />
      <AlertsFeed key={filter} filter={filter} />
    </PagePanel>
  );
}
