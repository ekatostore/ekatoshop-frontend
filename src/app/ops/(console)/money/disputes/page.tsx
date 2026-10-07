import { OpsPageBar, PageBarTitle } from "@/features/ops/components/page-bar";
import { guardArea } from "@/features/ops/guard";
import { ghs } from "@/features/shop/campaign-math";
import { rawServerJson } from "@/lib/api/raw-server";

export const metadata = { title: "Disputes" };

interface Dispute {
  id: string;
  paystack_id: string;
  amount: string;
  status: string;
  category: string;
  resolution: string;
  respond_by: string | null;
  resolved_at: string | null;
  order: { id: string; code: string; status: string; delivered_at: string | null; handed_over_at: string | null; handed_over_by: string | null } | null;
}

const d = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-");

/** Paystack chargebacks with each order's proof of delivery - answer them in the Paystack dashboard. */
export default async function DisputesPage() {
  await guardArea("ledger_finance");
  const rows = await rawServerJson<Dispute[]>("staff", "/api/v1/finance/disputes/").catch(() => null);
  return (
    <div className="flex flex-col gap-3.5">
      <OpsPageBar title={<PageBarTitle title="Disputes" />} />
      <p className="-mt-1 text-body text-secondary-text">
        Paystack chargebacks. Answer each one in the Paystack dashboard before its respond-by date, using the proof of delivery shown here.
      </p>
      {!rows ? <p className="text-body text-signal-bad">Couldn’t load disputes.</p> : null}
      {rows && !rows.length ? <p className="py-10 text-center text-body text-secondary-text">No disputes.</p> : null}
      <ul className="flex flex-col gap-3">
        {rows?.map((x) => (
          <li key={x.id} className="grid gap-3 rounded-card border border-border-card bg-surface p-4 lg:grid-cols-2">
            <div>
              <p className="font-bold text-body text-ink">
                {x.order ? <a href={`/ops/orders/${x.order.id}`} className="font-mono hover:underline">{x.order.code}</a> : "Unknown order"} · {ghs(Number(x.amount))}
              </p>
              <p className="text-caption text-secondary-text">
                {x.category || "dispute"} · {x.resolved_at ? `resolved (${x.resolution || "closed"})` : x.status || "open"}
              </p>
              {!x.resolved_at ? <p className="mt-1 font-semibold text-caption text-signal-bad">Respond by {d(x.respond_by)}</p> : null}
            </div>
            <div className="rounded-box bg-background-modal p-3 text-caption">
              <p className="font-semibold text-ink">Proof of delivery</p>
              {x.order?.handed_over_at ? (
                <p className="text-secondary-text">
                  Handed over {d(x.order.handed_over_at)} by {x.order.handed_over_by ?? "staff"} - the buyer’s handover code was confirmed.
                </p>
              ) : x.order?.delivered_at ? (
                <p className="text-secondary-text">Marked delivered {d(x.order.delivered_at)} (no handover code on record).</p>
              ) : (
                <p className="text-signal-warn">Not delivered yet - if the group buy is still open, refunding may be simplest.</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
