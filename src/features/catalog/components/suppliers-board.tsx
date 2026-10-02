import { format, parseISO } from "date-fns";
import Link from "next/link";

import { MobileRow, MobileRows } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { poPill } from "@/features/fulfilment/format";
import type { PurchaseOrder } from "@/features/fulfilment/types";
import { cn } from "@/lib/cn";

import { leadLabel, onTime, percentLabel, placeLabel, waLink } from "../format";
import type { Supplier } from "../types";
import { RevealOnSelect, SupplierActions } from "./supplier-actions";

const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";
const TONE = { good: "text-signal-good", warn: "text-signal-urgent", bad: "text-signal-bad", muted: "text-muted" } as const;
const PO_TONE = { good: "text-signal-good", warn: "text-signal-urgent", bad: "text-signal-bad", info: "text-signal-info", neutral: "text-secondary-text" } as const;

/** Suppliers table (wireframe 30). Rows select the side panel. */
export function SuppliersTable({
  suppliers,
  categoryNames,
  selectedId,
  hrefFor,
}: {
  suppliers: Supplier[];
  categoryNames: Map<string, string>;
  selectedId: string | null;
  hrefFor: (id: string) => string;
}) {
  const cats = (s: Supplier) => (s.categories ?? []).map((c) => categoryNames.get(c) ?? "").filter(Boolean).join(", ") || "-";
  if (suppliers.length === 0) {
    return (
      <p className="rounded-card border border-border-card bg-surface px-5 py-8 text-center text-body text-secondary-text">
        No suppliers yet. Add the first one to start issuing POs.
      </p>
    );
  }
  return (
    <>
      <div className="hidden overflow-hidden rounded-card border border-border-card bg-surface md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-body">
            <thead className="border-border-hairline border-b bg-table-head">
              <tr>
                <th className={`${HEAD} pl-4`}>Supplier</th>
                <th className={HEAD}>Contact</th>
                <th className={HEAD}>MOQ</th>
                <th className={HEAD}>Lead time</th>
                <th className={HEAD}>On-time</th>
                <th className={`${HEAD} pr-4`}>Categories</th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s) => {
                const ot = onTime(s.on_time_rate);
                const on = s.id === selectedId;
                return (
                  <tr key={s.id} aria-selected={on} className={cn("border-border-hairline border-b last:border-0", on ? "bg-accent/5" : "hover:bg-table-head")}>
                    <td className="py-3 pr-3 pl-4">
                      <Link href={hrefFor(s.id)} scroll={false} className="font-semibold text-ink hover:underline">
                        {s.company_name}
                      </Link>
                      <span className="block font-mono text-caption text-secondary-text">{placeLabel(s)}</span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="block text-ink">{s.contact_person || "-"}</span>
                      {s.whatsapp_phone ? <span className="block font-mono text-caption text-secondary-text">{s.whatsapp_phone}</span> : null}
                    </td>
                    <td className="px-3 py-3 font-mono text-ink">{s.min_order_qty ?? "-"}</td>
                    <td className="px-3 py-3 font-mono text-ink">{leadLabel(s)}</td>
                    <td className={cn("px-3 py-3 font-mono", TONE[ot.tone])}>{ot.label}</td>
                    <td className="py-3 pr-4 pl-3 text-secondary-text">{cats(s)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <MobileRows>
        {suppliers.map((s) => {
          const ot = onTime(s.on_time_rate);
          return (
            <MobileRow
              key={s.id}
              href={`${hrefFor(s.id)}#supplier-detail`}
              selected={s.id === selectedId}
              title={s.company_name}
              trailing={<span className={TONE[ot.tone]}>{ot.label}</span>}
              meta={
                <>
                  {placeLabel(s)} · MOQ <span className="font-mono">{s.min_order_qty ?? "-"}</span> · <span className="font-mono">{leadLabel(s)}</span>
                  <br />
                  {cats(s)}
                </>
              }
            />
          );
        })}
      </MobileRows>
    </>
  );
}

/** The selected supplier (wireframe 30, right). */
export function SupplierPanel({
  supplier,
  pos,
  poCount,
  canEdit,
}: {
  supplier: Supplier;
  /** Recent POs for this supplier (open ones are listed). */
  pos: PurchaseOrder[];
  poCount: number | null;
  canEdit: boolean;
}) {
  const open = pos.filter((p) => p.stage !== "received");
  const wa = waLink(supplier.whatsapp_phone);
  const since = supplier.created_at ? `Supplier since ${format(parseISO(supplier.created_at), "MMM yyyy")}` : null;
  const count = supplier.po_count ?? poCount;
  const rows: [string, string][] = [
    ["WhatsApp", supplier.whatsapp_phone || "-"],
    ["Payment terms", supplier.payment_terms || "-"],
    ["Incoterm", supplier.incoterm || "-"],
    ["Avg lead (actual)", supplier.avg_lead_days ? `${Number(supplier.avg_lead_days).toFixed(1)}d` : "-"],
    ["Defect rate", percentLabel(supplier.defect_rate)],
  ];
  return (
    <aside id="supplier-detail" className="flex scroll-mt-20 flex-col gap-4 rounded-card border border-border-card bg-surface p-5 lg:sticky lg:top-20">
      <div className="border-border-hairline border-b pb-3">
        {supplier.is_active === false ? (
          <p className="mb-2 inline-flex rounded-full bg-background-modal px-2.5 py-0.5 font-semibold text-caption text-secondary-text">Removed</p>
        ) : null}
        <h2 className="font-bold text-title-lg text-ink">{supplier.company_name}</h2>
        <p className="font-mono text-caption text-secondary-text">
          {[since, count !== null && count !== undefined ? `${count} PO${count === 1 ? "" : "s"}` : null].filter(Boolean).join(" · ") || placeLabel(supplier)}
        </p>
      </div>
      <RevealOnSelect id={supplier.id} />
      {canEdit ? <SupplierActions id={supplier.id} name={supplier.company_name} active={supplier.is_active !== false} /> : null}
      <dl className="flex flex-col text-body">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 py-1.5">
            <dt className="text-secondary-text">{label}</dt>
            <dd className={cn("text-right text-ink", /\d/.test(value) && "font-mono")}>{value}</dd>
          </div>
        ))}
      </dl>
      <div>
        <h3 className="mb-1 font-bold text-body text-ink">Open POs</h3>
        {open.length === 0 ? (
          <p className="text-body text-secondary-text">None right now.</p>
        ) : (
          <ul className="flex flex-col">
            {open.slice(0, 6).map((po) => {
              const pill = poPill(po);
              return (
                <li key={po.id} className="flex items-center justify-between gap-3 border-border-hairline border-b py-2 last:border-0">
                  <Link href={`/ops/fulfillment?po=${po.id}#po-detail`} className="font-mono text-body text-ink hover:underline">
                    {po.code}
                  </Link>
                  <span className={cn("text-body", PO_TONE[pill.tone])}>{pill.label}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="flex flex-col gap-2">
        {wa ? (
          <a href={wa} target="_blank" rel="noreferrer" className={buttonVariants({ intent: "ghost", size: "desktop", block: true })}>
            Message on WhatsApp
          </a>
        ) : null}

      </div>
    </aside>
  );
}
