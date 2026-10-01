import Link from "next/link";

import { PageLinks, PagePanel } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { can, canMoveMoney } from "@/features/auth/permissions";
import { getSupplier } from "@/features/catalog/queries";
import { CreateShipment } from "@/features/fulfilment/components/create-shipment";
import { PoBoard } from "@/features/fulfilment/components/po-board";
import { PoDetailPanel } from "@/features/fulfilment/components/po-detail-panel";
import { ShipmentsHeaderActions } from "@/features/fulfilment/components/shipment-board-controls";
import { FeaturedShipment, ShipmentsTable } from "@/features/fulfilment/components/shipments-board";
import { getPoCounts, getPurchaseOrder, getShipment, listPurchaseOrders, listShipments } from "@/features/fulfilment/queries";
import type { POStage, ShipmentStage } from "@/features/fulfilment/types";
import { guardArea } from "@/features/ops/guard";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return { title: first((await searchParams).tab) === "shipments" ? "Shipments" : "Purchase orders" };
}

/**
 * /ops/fulfillment - Purchase orders (wireframe 17, default) and
 * ?tab=shipments (wireframe 20). `?po=` selects the PO in the side panel;
 * `?focus=` features a shipment. `stage`/`search`/`page` still filter.
 */
export default async function FulfilmentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await guardArea("shipments");
  const sp = await searchParams;
  const now = new Date();
  const pageParam = Number.parseInt(first(sp.page) ?? "1", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
  const search = first(sp.search);
  const stage = first(sp.stage);
  const canEdit = can(me, "shipments", "edit");

  const keep = (extra: Record<string, string>) => {
    const q = new URLSearchParams();
    for (const k of ["tab", "search", "stage", "page"]) {
      const v = first(sp[k]);
      if (v) q.set(k, v);
    }
    for (const [k, v] of Object.entries(extra)) q.set(k, v);
    return `/ops/fulfillment?${q.toString()}`;
  };

  if (first(sp.tab) === "shipments") {
    const list = await listShipments({
      page,
      ...(search ? { search } : {}),
      ...(stage ? { current_stage: stage as ShipmentStage } : {}),
    });
    const focusId = first(sp.focus);
    const onPage = list.results.find((s) => s.id === focusId);
    const featured =
      onPage ??
      (focusId ? await getShipment(focusId) : null) ??
      list.results.find((s) => s.current_stage !== "delivered") ??
      list.results[0] ??
      null;
    const firstLine = featured?.lines[0];
    const supplier =
      featured?.supplier_name ??
      (firstLine ? ((await getPurchaseOrder(firstLine.purchase_order).catch(() => null))?.supplier_name ?? null) : null);
    const product = firstLine?.campaign_title ?? "order";

    return (
      <PagePanel
        title="Shipments"
        actions={
          <>
            <ShipmentsHeaderActions featured={featured} product={product} canEdit={canEdit} />
            {can(me, "shipments", "create") ? <CreateShipment /> : null}
          </>
        }
      >
        {featured ? <FeaturedShipment shipment={featured} supplier={supplier} product={product} canEdit={canEdit} /> : null}
        <ShipmentsTable shipments={list.results} focusId={featured?.id ?? null} hrefFor={(id) => keep({ focus: id })} />
        {list.count > PAGE_SIZE ? (
          <PageLinks page={page} totalPages={Math.ceil(list.count / PAGE_SIZE)} hrefFor={(p) => keep({ page: String(p) })} />
        ) : null}
      </PagePanel>
    );
  }

  const [counts, list] = await Promise.all([
    getPoCounts(now),
    listPurchaseOrders({ page, ...(search ? { search } : {}), ...(stage ? { stage: stage as POStage } : {}) }),
  ]);
  const poId = first(sp.po);
  const selected = (poId ? (list.results.find((p) => p.id === poId) ?? (await getPurchaseOrder(poId))) : null) ?? list.results[0] ?? null;
  const supplier = selected ? await getSupplier(selected.supplier).catch(() => null) : null;
  const lead =
    supplier?.lead_time_min && supplier.lead_time_max
      ? `${supplier.lead_time_min}–${supplier.lead_time_max} days`
      : supplier?.lead_time_max
        ? `${supplier.lead_time_max} days`
        : null;

  return (
    <PagePanel
      title="Purchase orders"
      actions={
        can(me, "shipments", "create") ? (
          <Link href="/ops/fulfillment/purchase-orders/new" className={buttonVariants({ size: "desktop", className: "w-full sm:w-auto" })}>
            + Manual PO
          </Link>
        ) : null
      }
    >
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          <PoBoard counts={counts} orders={list.results} selectedId={selected?.id ?? null} hrefFor={(id) => `${keep({ po: id })}#po-detail`} now={now} />
          {list.count > PAGE_SIZE ? (
            <PageLinks page={page} totalPages={Math.ceil(list.count / PAGE_SIZE)} hrefFor={(p) => keep({ page: String(p) })} />
          ) : null}
        </div>
        {selected ? (
          <PoDetailPanel po={selected} leadTime={lead} canMoney={canMoveMoney(me)} canAdvance={canEdit} />
        ) : null}
      </div>
    </PagePanel>
  );
}
