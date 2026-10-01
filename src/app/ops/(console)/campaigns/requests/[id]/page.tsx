import { format, parseISO } from "date-fns";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Avatar, Pill } from "@/components/ui";
import { can } from "@/features/auth/permissions";
import { OpsPageBar, PageBarTitle } from "@/features/ops/components/page-bar";
import { guardArea } from "@/features/ops/guard";
import { DemandActions } from "@/features/ops-requests/components/demand-actions";
import { priceText } from "@/features/ops-requests/components/demand-list";
import { getDemandGroup, linkableCampaigns, similarDemand } from "@/features/ops-requests/queries";
import { STATUS_TONE } from "@/features/ops-requests/types";
import { formatNational } from "@/lib/format/phone";

export const metadata = { title: "Product request" };
export const dynamic = "force-dynamic";

const day = (iso: string) => format(parseISO(iso), "d MMM yyyy");

export default async function ProductRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await guardArea("campaigns");
  const { id } = await params;
  const canEdit = can(me, "campaigns", "edit");
  const [group, similar, campaigns] = await Promise.all([getDemandGroup(id), similarDemand(id), canEdit ? linkableCampaigns() : Promise.resolve([])]);
  if (!group) notFound();

  const stats = [
    { label: "People asking", value: String(group.people) },
    { label: "Units wanted", value: String(group.total_quantity) },
    { label: "They’d pay", value: priceText(group.price) },
    { label: "Asking since", value: day(group.first_at) },
  ];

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
                <span className="mx-1">/</span>
                <Link href="/ops/campaigns/requests" className="hover:text-ink hover:underline">
                  Requests
                </Link>
              </>
            }
            title={group.product_text}
          />
        }
      />

      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-3.5">
          <section className="rounded-card border border-border-card bg-surface p-4 sm:px-5">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone={STATUS_TONE[group.status]}>{group.status_label}</Pill>
              {group.expires_at && group.status !== "seeded" ? <span className="text-caption text-muted">Kept until {day(group.expires_at)}</span> : null}
            </div>
            <dl className="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {stats.map((s) => (
                <div key={s.label} className="rounded-box bg-background-modal px-3 py-2.5">
                  <dt className="text-caption text-secondary-text">{s.label}</dt>
                  <dd className="mt-0.5 truncate font-bold font-mono text-body-lg text-ink">{s.value}</dd>
                </div>
              ))}
            </dl>
            {group.variants.length > 1 ? (
              <p className="mt-3.5 text-caption text-secondary-text">
                Also asked as: {group.variants.slice(1).map((v) => `“${v}”`).join(", ")}
              </p>
            ) : null}
            {group.photos.length ? (
              <ul className="mt-3.5 flex flex-wrap gap-2" aria-label="Photos buyers attached">
                {group.photos.map((src) => (
                  <li key={src}>
                    <a href={src} target="_blank" rel="noreferrer" className="block size-20 overflow-hidden rounded-box border border-border-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                      {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary URL */}
                      <img src={src} alt="Buyer’s photo" className="size-full object-cover" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className="overflow-hidden rounded-card border border-border-card bg-surface">
            <h2 className="border-border-hairline border-b px-4 py-3 font-semibold text-title text-ink sm:px-5">Who asked ({group.requests.length})</h2>
            <ul className="divide-y divide-border-hairline">
              {group.requests.map((r) => (
                <li key={r.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                  <Avatar name={r.customer.name} src={r.customer.avatar_url} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2 text-body">
                      {r.customer.phone ? (
                        <Link href={`/ops/customers/${r.customer.id}`} className="font-semibold text-ink hover:underline">
                          {r.customer.name}
                        </Link>
                      ) : (
                        <span className="font-semibold text-ink">{r.customer.name}</span>
                      )}
                      {r.customer.phone ? <span className="font-mono text-caption text-secondary-text">{formatNational(r.customer.phone)}</span> : null}
                      <span className="text-caption text-muted">{day(r.created_at)}</span>
                    </p>
                    <p className="mt-0.5 text-body text-secondary-text">“{r.product_text}”</p>
                    <p className="mt-1 flex flex-wrap gap-x-3 font-mono text-caption text-secondary-text">
                      <span>{r.willing_price ? `up to ₵${Number(r.willing_price).toLocaleString("en-GH")}` : "no price given"}</span>
                      <span>{r.quantity ?? 1} unit{(r.quantity ?? 1) === 1 ? "" : "s"}</span>
                      {r.link ? (
                        <a href={r.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-sans text-accent hover:underline">
                          link <ExternalLink className="size-3" aria-hidden />
                        </a>
                      ) : null}
                      {r.photo_url ? (
                        <a href={r.photo_url} target="_blank" rel="noreferrer" className="font-sans text-accent hover:underline">
                          photo
                        </a>
                      ) : null}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="min-w-0">
          <DemandActions group={group} campaigns={campaigns} similar={similar} canEdit={canEdit} />
        </aside>
      </div>
    </div>
  );
}
