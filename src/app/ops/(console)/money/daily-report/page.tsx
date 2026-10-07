import { OpsPageBar, PageBarTitle } from "@/features/ops/components/page-bar";
import { guardArea } from "@/features/ops/guard";
import { ghs } from "@/features/shop/campaign-math";
import { rawServerJson } from "@/lib/api/raw-server";

export const metadata = { title: "Daily report" };

interface Sum { count: number; amount: string }
interface Report {
  date: string;
  money_in: { paystack: Sum; manual: Sum; wallet_used: Sum };
  money_out: { refunds_to_source: Sum; refunds_to_wallet: Sum };
  settled_to_bank: { count: number; amount: string; fees: string };
  needs_attention: Record<string, number>;
}

const ATTENTION: Record<string, [string, string]> = {
  refunds_failed: ["Failed refunds", "/ops/money?status=failed"],
  refunds_held_for_review: ["Refunds held for review", "/ops/money"],
  approvals_pending: ["Waiting for a second approver", "/ops/money/approvals"],
  manual_unmatched: ["Recorded payments with no matching deposit", "/ops/money"],
  disputes_open: ["Open Paystack disputes", "/ops/money/disputes"],
};

/** One day's money: in, out, settled to the bank - and what needs a person. */
export default async function DailyReportPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await guardArea("ledger_finance");
  const { date } = await searchParams;
  const r = await rawServerJson<Report>("staff", `/api/v1/finance/daily-report/${date ? `?date=${encodeURIComponent(date)}` : ""}`).catch(() => null);
  const row = (label: string, s: Sum) => (
    <div className="flex justify-between gap-3 py-2 text-body">
      <span className="text-ink">{label} <span className="text-caption text-muted">({s.count})</span></span>
      <span className="font-mono tabular-nums text-ink">{ghs(Number(s.amount))}</span>
    </div>
  );
  return (
    <div className="flex flex-col gap-3.5">
      <OpsPageBar title={<PageBarTitle title="Daily report" />} />
      <form className="flex items-center gap-2 text-body">
        <label htmlFor="d" className="text-secondary-text">Day</label>
        <input id="d" type="date" name="date" defaultValue={r?.date ?? date} className="h-9 rounded-input border border-border-card bg-surface px-2 text-ink" />
        <button className="h-9 rounded-btn border border-border-card px-3 font-semibold text-ink">Show</button>
      </form>
      {!r ? (
        <p className="text-body text-signal-bad">Couldn’t load the report.</p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-3">
          <section className="rounded-card border border-border-card bg-surface p-4">
            <h2 className="font-bold text-body text-ink">Money in</h2>
            <div className="divide-y divide-border-hairline">
              {row("Paystack", r.money_in.paystack)}
              {row("Recorded by staff", r.money_in.manual)}
              {row("Wallet credit used", r.money_in.wallet_used)}
            </div>
          </section>
          <section className="rounded-card border border-border-card bg-surface p-4">
            <h2 className="font-bold text-body text-ink">Money out</h2>
            <div className="divide-y divide-border-hairline">
              {row("Refunds back to source", r.money_out.refunds_to_source)}
              {row("Refunds to wallets", r.money_out.refunds_to_wallet)}
            </div>
            <h2 className="mt-3 font-bold text-body text-ink">Paystack paid to the bank</h2>
            <div className="flex justify-between py-2 text-body">
              <span className="text-ink">{r.settled_to_bank.count} settlement(s) · fees {ghs(Number(r.settled_to_bank.fees))}</span>
              <span className="font-mono tabular-nums text-ink">{ghs(Number(r.settled_to_bank.amount))}</span>
            </div>
          </section>
          <section className="rounded-card border border-border-card bg-surface p-4">
            <h2 className="font-bold text-body text-ink">Needs attention</h2>
            <ul className="divide-y divide-border-hairline">
              {Object.entries(r.needs_attention).map(([k, n]) => (
                <li key={k} className="flex justify-between gap-3 py-2 text-body">
                  <a href={ATTENTION[k]?.[1] ?? "/ops/money"} className="text-ink hover:underline">{ATTENTION[k]?.[0] ?? k}</a>
                  <span className={`font-bold tabular-nums ${n ? "text-signal-warn" : "text-muted"}`}>{n}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
