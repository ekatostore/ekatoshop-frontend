import Link from "next/link";

import { LinkTabs } from "@/components/ui";
import { can } from "@/features/auth/permissions";
import { OpsPageBar, PageBarTitle } from "@/features/ops/components/page-bar";
import { guardArea } from "@/features/ops/guard";
import { ReviewModeration } from "@/features/reviews/components/review-moderation";
import { listStaffReviews } from "@/features/reviews/queries";

export const metadata = { title: "Reviews" };

const TABS = [
  { value: "all", label: "All" },
  { value: "published", label: "Published" },
  { value: "hidden", label: "Hidden" },
] as const;

/** Verified product reviews: read them, hide abusive ones (audited), publish again. */
export default async function ReviewsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await guardArea("campaigns");
  const sp = await searchParams;
  const status = typeof sp.status === "string" && (sp.status === "published" || sp.status === "hidden") ? sp.status : "all";
  const page = Math.max(1, Number(sp.page) || 1);
  const list = await listStaffReviews({ status, page }).catch(() => null);
  const canEdit = can(me, "campaigns", "edit");

  return (
    <div className="flex flex-col gap-3.5">
      <OpsPageBar
        title={
          <PageBarTitle
            crumbs={
              <>
                <Link href="/ops/campaigns" className="hover:text-ink hover:underline">Campaigns</Link>
                <span className="mx-1">/</span>Reviews
              </>
            }
            title="Product reviews"
          />
        }
      />
      <p className="-mt-1 text-body text-secondary-text">From verified buyers, after delivery. They show on every group buy of the same product.</p>
      <LinkTabs
        label="Review status"
        active={status}
        tabs={TABS.map((t) => ({ value: t.value, label: t.label }))}
        hrefFor={(s) => (s === "all" ? "/ops/campaigns/reviews" : `/ops/campaigns/reviews?status=${s}`)}
      />
      {list ? <ReviewModeration reviews={list.results} canEdit={canEdit} /> : <p className="text-body text-signal-bad">Couldn’t load reviews. Try again.</p>}
      {list?.next ? (
        <Link href={`/ops/campaigns/reviews?${new URLSearchParams({ ...(status !== "all" ? { status } : {}), page: String(page + 1) })}`} className="self-start font-semibold text-accent text-body hover:underline">
          Older reviews
        </Link>
      ) : null}
    </div>
  );
}
