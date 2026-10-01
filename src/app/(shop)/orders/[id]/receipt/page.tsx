import { notFound } from "next/navigation";

import { Callout } from "@/components/ui";

import { fetchOrderX, fetchReceiptRaw } from "@/features/account/server";
import { paidWith } from "@/features/checkout/checkout-flow";
import { COMPANY } from "@/features/fulfilment/company";
import { ReceiptButtons, ShareReceipt } from "@/features/orders/components/receipt-actions";
import { PDF_PROBLEM_MESSAGE, pdfProblemFrom } from "@/features/orders/receipt-download";
import { dateTime, shortDate } from "@/features/orders/order-view";
import { normalizeReceipt, RECEIPT_TITLE, type Receipt } from "@/features/orders/receipt";
import { dayMonth, deliveryLabel } from "@/features/shop/campaign-math";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { getCustomerMe } from "@/features/shop/customer-session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Receipt" };

const n2 = (v: string | number) => Number(v).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const n0 = (v: string | number) => Number(v).toLocaleString("en-GH", { maximumFractionDigits: 2 });

/** Receipt (design). Prints what the backend returns (A12), filling gaps from the order. Never computes tax. */
export default async function ReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  // Set by the PDF download route when there was no PDF to give (a known code only).
  const pdfIssue = pdfProblemFrom((await searchParams).pdf);
  const [o, served, me] = await Promise.all([fetchOrderX(id), fetchReceiptRaw(id), getCustomerMe()]);
  if (!o) notFound();

  const built: Receipt = {
    title: RECEIPT_TITLE,
    number: o.code.replace(/^#/, ""),
    issued_at: o.payment?.paid_at ?? o.created_at,
    seller: { name: COMPANY.name, address: COMPANY.address.replace(/, Ghana$/, ""), tin: COMPANY.tin },
    billed_to: {
      name: o.ship_to?.name ?? me?.full_name ?? "",
      phone: o.ship_to?.phone ?? me?.phone ?? "",
      address: o.ship_to ? [o.ship_to.line1, o.ship_to.area, o.ship_to.city].filter(Boolean).join(", ") : (o.ship_to_summary ?? ""),
    },
    lines: [{ description: o.campaign_title, campaign_code: o.campaign_code, tier: o.tier_label, qty: o.quantity, unit: o.unit_price_locked, total: String(Number(o.unit_price_locked) * o.quantity) }],
    delivery: o.delivery_fee && Number(o.delivery_fee) ? { label: deliveryLabel(o.ship_to?.region ?? null, o.ship_to?.city ?? null), amount: o.delivery_fee } : null,
    // Only what the backend recorded - the page never works tax out itself.
    vat: o.vat_amount && Number(o.vat_amount) ? { rate: "", amount: o.vat_amount, included: true } : null,
    total: o.total_amount,
    payment: o.payment?.reference ? { method: paidWith(o.payment) ?? "", reference: o.payment.reference, paid_at: o.payment.paid_at ?? o.created_at } : null,
    notes: ["Import duty and clearing included."],
  };
  const r = normalizeReceipt(served, built);
  // The backend's title uses an em dash; accept a hyphen too.
  const [heading, sub] = r.title.split(/\s+[-\u2014]\s+/);
  const paidInFull = o.escrow_state === "held" || o.escrow_state === "released";

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4">
      <style>{`@media print { header, nav, .no-print { display: none !important; } body, main { background: #fff !important; } .receipt { border: 0 !important; box-shadow: none !important; } }`}</style>
      <MobileBar title="Receipt" backHref={`/orders/${o.id}`} right={<ShareReceipt title={`Receipt ${r.number}`} />} />

      <article className="receipt eka-rise rounded-card border border-border-card bg-surface p-5 sm:p-6">
        <header className="flex items-start justify-between gap-4 border-border-hairline border-b pb-4">
          <div>
            <p className="font-bold text-body-lg text-ink">{r.seller.name}</p>
            <p className="text-caption text-secondary-text">{r.seller.address}</p>
            {r.seller.tin ? <p className="text-caption text-secondary-text">TIN {r.seller.tin}</p> : null}
          </div>
          <div className="text-right font-mono">
            <p className="font-bold text-body text-ink uppercase tracking-[0.08em]">{heading}</p>
            {sub ? <p className="font-sans text-caption text-secondary-text">{sub.charAt(0).toUpperCase() + sub.slice(1)}</p> : null}
            <p className="text-caption text-secondary-text">{r.number}</p>
            <p className="text-caption text-secondary-text">{dayMonth(r.issued_at, true)}</p>
          </div>
        </header>

        <section className="border-border-hairline border-b py-4">
          <p className="font-mono text-caption text-muted uppercase tracking-[0.1em]">Billed to</p>
          <p className="mt-1 text-body text-ink">{[r.billed_to.name, r.billed_to.phone].filter(Boolean).join(" · ")}</p>
          {r.billed_to.address ? <p className="text-body text-ink">{r.billed_to.address}</p> : null}
        </section>

        <div className="overflow-x-auto">
          <table className="w-full text-body">
            <thead>
              <tr className="border-ink border-b-2 text-left font-mono text-caption text-secondary-text uppercase tracking-[0.06em]">
                <th className="py-2 pr-2 font-medium">Item</th>
                <th className="px-2 py-2 font-medium">Qty</th>
                <th className="px-2 py-2 font-medium">Unit</th>
                <th className="py-2 pl-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {r.lines.map((l) => (
                <tr key={l.description} className="border-border-hairline border-b align-top">
                  <td className="py-3 pr-2 text-ink">
                    {l.description}
                    {l.campaign_code || l.tier ? <span className="block text-caption text-muted">{[l.campaign_code ? `campaign #${l.campaign_code}` : null, l.tier].filter(Boolean).join(" · ")}</span> : null}
                  </td>
                  <td className="px-2 py-3 font-mono text-ink">{l.qty}</td>
                  <td className="px-2 py-3 font-mono text-ink">{n0(l.unit)}</td>
                  <td className="py-3 pl-2 text-right font-mono text-ink">{n0(l.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="flex flex-col gap-2 border-ink border-b-2 py-3 text-body">
          {r.delivery ? <div className="flex justify-between"><dt className="text-secondary-text">{r.delivery.label}</dt><dd className="font-mono text-ink">{n0(r.delivery.amount)}</dd></div> : null}
          {r.vat ? <div className="flex justify-between"><dt className="text-secondary-text">VAT{r.vat.rate ? ` (${r.vat.rate}${r.vat.included ? ", included" : ""})` : r.vat.included ? " (included)" : ""}</dt><dd className="font-mono text-ink">{n2(r.vat.amount)}</dd></div> : null}
        </dl>
        <div className="flex items-baseline justify-between pt-3">
          <p className="font-bold text-body-lg text-ink">{paidInFull ? "Paid in full" : "Total"}</p>
          <p className="font-bold font-mono text-display lg:text-[1.4rem] lg:leading-[inherit] text-ink">GHS {n2(r.total)}</p>
        </div>
        <footer className="mt-4 text-caption text-muted">
          {r.payment ? <p>{[r.payment.method, `ref ${r.payment.reference}`, dateTime(r.payment.paid_at)].filter(Boolean).join(" · ")}</p> : <p>Order placed {shortDate(o.created_at)}</p>}
          {r.notes.map((n) => <p key={n}>{n}</p>)}
        </footer>
      </article>

      {pdfIssue ? (
        <Callout tone={pdfIssue === "failed" ? "error" : "info"} className="mt-4">
          {PDF_PROBLEM_MESSAGE[pdfIssue]}
        </Callout>
      ) : null}
      <ReceiptButtons orderId={o.id} pdfUrl={served ? `/orders/${o.id}/receipt/download` : null} email={served ? (me?.email ? { address: me.email, verified: me.email_verified !== false } : null) : undefined} />
    </div>
  );
}
