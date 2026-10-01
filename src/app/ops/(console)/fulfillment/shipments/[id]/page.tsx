import { ChevronLeft, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Callout, Card, CardBody, CardHeader, DataList, type DataRow, PageHeader, Pill, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { can } from "@/features/auth/permissions";
import { ReceiveLine } from "@/features/fulfilment/components/receive-line";
import { ShipmentActions } from "@/features/fulfilment/components/shipment-actions";
import { shipmentStageLabel, shipmentStageMeta } from "@/features/fulfilment/format";
import { getShipment } from "@/features/fulfilment/queries";
import { guardArea } from "@/features/ops/guard";
import { formatDate } from "@/lib/format/date";

export const dynamic = "force-dynamic";

export default async function ShipmentPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await guardArea("shipments");
  const { id } = await params;
  const shipment = await getShipment(id);
  if (!shipment) notFound();

  const meta = shipmentStageMeta(shipment.current_stage);
  const canEdit = can(me, "shipments", "edit");

  const facts: DataRow[] = [
    { label: "Mode", value: <span className="capitalize">{shipment.mode}</span> },
    { label: "Route", value: `${shipment.route_origin || "-"} → ${shipment.route_destination || "-"}` },
    { label: "Units", value: shipment.units ?? "-" },
    { label: "Orders in batch", value: shipment.order_count ?? "-" },
    { label: "ETA", value: shipment.eta ? formatDate(shipment.eta) : "-" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <Link href="/ops/fulfillment?tab=shipments" className="inline-flex items-center gap-1 text-caption text-secondary-text hover:text-ink">
          <ChevronLeft className="size-3.5" /> Fulfilment
        </Link>
        <div className="flex items-center gap-2">
          <Pill tone={meta.tone}>{meta.label}</Pill>
          <span className="font-mono text-caption text-muted">{shipment.code}</span>
        </div>
        <PageHeader title={`Shipment ${shipment.code}`} />
      </div>

      {shipment.exception_flag ? (
        <Callout tone="warn" title="Exception flagged">
          {shipment.exception_note || "This shipment has an open exception."}
        </Callout>
      ) : null}

      <Card>
        <CardHeader title="Actions" />
        <CardBody>
          <ShipmentActions
            shipment={{
              id: shipment.id,
              code: shipment.code,
              current_stage: shipment.current_stage,
              exception_flag: shipment.exception_flag,
              order_count: shipment.order_count,
              location: shipment.route_destination || null,
            }}
            canEdit={canEdit}
            detail={shipment}
          />
        </CardBody>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Details" />
          <CardBody>
            <DataList rows={facts} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Timeline" />
          {shipment.events.length === 0 ? (
            <CardBody>
              <p className="text-body text-secondary-text">No movements recorded yet.</p>
            </CardBody>
          ) : (
            <CardBody>
              <ol className="flex flex-col gap-3 border-border-hairline border-l pl-4">
                {shipment.events.map((event) => (
                  <li key={event.id} className="relative">
                    <span className="-left-[21px] absolute top-1 size-3 rounded-full bg-accent" />
                    <p className="font-medium text-body text-ink">{shipmentStageLabel(event.to_stage)}</p>
                    <p className="text-caption text-secondary-text">
                      {formatDate(event.stage_date)}
                      {typeof event.notified_count === "number" ? ` · notified ${event.notified_count}` : ""}
                    </p>
                    {event.note ? <p className="text-caption text-secondary-text">{event.note}</p> : null}
                  </li>
                ))}
              </ol>
            </CardBody>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="Line items" />
        <TableScroll>
          <Table>
            <THead>
              <Tr>
                <Th>PO line</Th>
                <Th className="text-right">Units</Th>
                <Th className="text-right">Received</Th>
                <Th>Discrepancy</Th>
              </Tr>
            </THead>
            <TBody>
              {shipment.lines.map((line) => (
                <Tr key={line.id}>
                  <Td>
                    <span className="font-mono text-caption text-ink">{line.po_code || line.purchase_order.slice(0, 8)}</span>
                    {line.campaign_title ? <span className="block text-caption text-secondary-text">{line.campaign_title}</span> : null}
                  </Td>
                  <Td className="text-right tabular-nums">{line.units}</Td>
                  <Td className="text-right">
                    <ReceiveLine lineId={line.id} units={line.units} unitsReceived={line.units_received} canEdit={canEdit} />
                  </Td>
                  <Td className="text-caption text-secondary-text">
                    {line.discrepancy_note ? (
                      <span className="inline-flex items-center gap-1 text-callout-warn-fg">
                        <TriangleAlert className="size-3.5" /> {line.discrepancy_note}
                      </span>
                    ) : (
                      "-"
                    )}
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableScroll>
      </Card>
    </div>
  );
}
