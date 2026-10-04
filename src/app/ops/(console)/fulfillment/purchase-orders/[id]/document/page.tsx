import { format, parseISO } from "date-fns";
import Link from "next/link";
import { notFound } from "next/navigation";

import { LinkArrow } from "@/components/ui/link-arrow";
import { getSupplier } from "@/features/catalog/queries";
import { PO_FOOTER } from "@/features/fulfilment/company";
import { getCompanyProfile } from "@/features/fulfilment/company-profile";
import { PoDocumentActions } from "@/features/fulfilment/components/po-document-actions";
import { getPurchaseOrder } from "@/features/fulfilment/queries";
import { guardArea } from "@/features/ops/guard";
import { formatWhole } from "@/lib/format/money";

export const dynamic = "force-dynamic";
export const metadata = { title: "Purchase order" };

const date = (iso: string) => format(parseISO(iso), "d MMM yyyy");

/**
 * The printable purchase order (wireframe 18b). Prints clean: the console
 * rail, top bar and the action buttons are hidden in print.
 */
export default async function PurchaseOrderDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const company = await getCompanyProfile();
  await guardArea("shipments");
  const po = await getPurchaseOrder((await params).id);
  if (!po) notFound();
  const supplier = await getSupplier(po.supplier).catch(() => null);

  const subtotal = po.lines.reduce((n, l) => n + Number(l.amount_cny || 0), 0) || Number(po.total_cny ?? 0);
  const pct = Number(po.deposit_pct ?? 30);
  const deposit = po.deposit_due_cny ? Number(po.deposit_due_cny) : Math.round((subtotal * pct) / 100);
  // Incoterms are stored with their named place ("FOB Guangzhou", "CIF Tema"); only a bare
  // code from older data ("FOB") gets the supplier's city added.
  const term = (po.incoterm || supplier?.incoterm || "").trim();
  const incoterm = term && !term.includes(" ") && supplier?.city ? `${term} ${supplier.city}` : term;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 print:max-w-none">
      <Link href={`/ops/fulfillment?po=${po.id}`} className="text-caption text-secondary-text hover:text-ink print:hidden">
        <LinkArrow back />Purchase orders
      </Link>

      <article className="rounded-card border border-border-card bg-surface px-5 py-6 sm:px-8 sm:py-8 print:border-0 print:p-0">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-bold text-heading text-ink">{company.name}</p>
            {company.address ? <p className="text-body text-secondary-text">{company.address}</p> : null}
            {company.tin || company.email ? (
              <p className="text-body text-secondary-text">{[company.tin ? `TIN ${company.tin}` : "", company.email].filter(Boolean).join(" · ")}</p>
            ) : null}
          </div>
          <div className="font-mono sm:text-right">
            <p className="font-bold text-body-lg text-ink tracking-wide">PURCHASE ORDER</p>
            <p className="text-body text-secondary-text">{po.code}</p>
            <p className="text-body text-secondary-text">{date(po.issued_at)}</p>
          </div>
        </header>

        <div className="mt-6 grid gap-5 border-border-hairline border-t pt-5 sm:grid-cols-2">
          <section>
            <h2 className="type-table-head mb-1.5">Supplier</h2>
            <p className="text-body text-ink">{supplier?.company_name ?? po.supplier_name ?? "-"}</p>
            {supplier?.contact_person ? <p className="text-body text-ink">Attn: {supplier.contact_person}</p> : null}
            {supplier?.whatsapp_phone ? <p className="text-body text-ink">{supplier.whatsapp_phone}</p> : null}
          </section>
          <section>
            <h2 className="type-table-head mb-1.5">Terms</h2>
            <p className="text-body text-ink">{po.payment_terms || supplier?.payment_terms || `${pct}% deposit`}</p>
            {incoterm ? <p className="text-body text-ink">{incoterm}</p> : null}
            {po.required_ship_date ? <p className="text-body text-ink">Ship by {date(po.required_ship_date)}</p> : null}
          </section>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse text-body">
            <thead>
              <tr className="border-ink border-t-2 border-b border-b-border-hairline">
                <th className="type-table-head py-2.5 pr-3 text-left">Description</th>
                <th className="type-table-head w-14 px-2 py-2.5 text-left">Qty</th>
                <th className="type-table-head w-20 px-2 py-2.5 text-left">Unit ¥</th>
                <th className="type-table-head w-24 py-2.5 pl-2 text-left">Amount ¥</th>
              </tr>
            </thead>
            <tbody>
              {po.lines.map((line) => (
                <tr key={line.id} className="border-border-hairline border-b">
                  <td className="py-3 pr-3 text-ink">{line.description || line.product_title || "-"}</td>
                  <td className="px-2 py-3 font-mono text-ink">{line.quantity}</td>
                  <td className="px-2 py-3 font-mono text-ink">{formatWhole(line.unit_cost_cny)}</td>
                  <td className="py-3 pl-2 font-mono text-ink">{formatWhole(line.amount_cny)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <dl className="mt-3 ml-auto flex max-w-xs flex-col gap-2 text-body">
          <div className="flex justify-between gap-6">
            <dt className="text-secondary-text">Subtotal</dt>
            <dd className="font-mono text-ink">¥ {formatWhole(subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-6 border-ink border-b-2 pb-2.5">
            <dt className="font-bold text-ink">Deposit due now ({pct}%)</dt>
            <dd className="font-bold font-mono text-ink">¥ {formatWhole(deposit)}</dd>
          </div>
        </dl>

        <p className="mt-6 text-caption text-muted">{PO_FOOTER}</p>
      </article>

      <PoDocumentActions poId={po.id} code={po.code} supplierEmail={supplier?.email ?? null} />
    </div>
  );
}
