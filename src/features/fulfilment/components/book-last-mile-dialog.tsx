"use client";

import { addDays, format, set } from "date-fns";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, Input, Select, ToggleRow } from "@/components/ui";
import { rawJson } from "@/lib/api/raw";
import { formatPesewasWhole, toPesewas } from "@/lib/format/money";

import { bookLastMile } from "../actions";

/** Proposed GET fulfillment/couriers/ row. */
interface Courier {
  id: string;
  name: string;
  contracted: boolean;
}

/** Used until the courier directory exists - free-text "Other" covers the rest. */
const FALLBACK_COURIERS: Courier[] = [
  { id: "bolt", name: "Bolt Drive", contracted: false },
  { id: "yango", name: "Yango Delivery", contracted: false },
  { id: "speedaf", name: "Speedaf", contracted: false },
  { id: "own", name: "Own rider", contracted: false },
];
const OTHER = "__other";

interface Slot {
  value: string;
  label: string;
  startIso: string;
  endIso: string;
}

/** Two-hour pickup slots over the next two days, skipping ones already past. */
function pickupSlots(now: Date): Slot[] {
  const starts = [8, 10, 12, 14, 16];
  const out: Slot[] = [];
  for (let day = 0; day < 3; day += 1) {
    const base = addDays(now, day);
    const dayLabel = day === 0 ? "Today" : day === 1 ? "Tomorrow" : format(base, "EEE d MMM");
    for (const h of starts) {
      const start = set(base, { hours: h, minutes: 0, seconds: 0, milliseconds: 0 });
      if (start.getTime() < now.getTime() + 60 * 60 * 1000) continue;
      const end = set(start, { hours: h + 2 });
      out.push({
        value: start.toISOString(),
        label: `${dayLabel}, ${format(start, "HH:mm")} – ${format(end, "HH:mm")}`,
        startIso: start.toISOString(),
        endIso: end.toISOString(),
      });
    }
  }
  return out;
}

/**
 * Book last-mile delivery for the orders in a batch (wireframe 15). The
 * courier, pickup window and photo-proof flag go to the documented endpoint;
 * quoted cost, buyer notification and the pickup range are requested fields.
 * POST fulfillment/shipments/{id}/last-mile/.
 */
export function BookLastMileDialog({
  open,
  onClose,
  shipmentId,
  shipmentCode,
  orderCount,
  location,
  orderId,
}: {
  open: boolean;
  onClose: () => void;
  shipmentId: string;
  shipmentCode: string;
  orderCount: number;
  /** Warehouse name, e.g. "Spintex". */
  location?: string | null;
  /** Book for this one order only. */
  orderId?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [couriers, setCouriers] = useState<Courier[]>(FALLBACK_COURIERS);
  const [courier, setCourier] = useState(FALLBACK_COURIERS[0]?.id ?? OTHER);
  const [otherName, setOtherName] = useState("");
  const [slot, setSlot] = useState("");
  const [cost, setCost] = useState("");
  const [notify, setNotify] = useState(true);
  const [photo, setPhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  const slots = useMemo(() => pickupSlots(now), [now]);
  const runSize = orderId ? 1 : orderCount;

  useEffect(() => {
    if (!open) return;
    setNow(new Date());
    setError(null);
    let cancelled = false;
    rawJson<Courier[] | { results: Courier[] }>("/api/v1/fulfillment/couriers/")
      .then((data) => {
        const list = Array.isArray(data) ? data : data.results;
        if (!cancelled && list.length) {
          setCouriers(list);
          setCourier(list.find((c) => c.contracted)?.id ?? list[0]?.id ?? OTHER);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (open && !slots.some((s) => s.value === slot)) {
      // Default to the first slot tomorrow morning, as in the design.
      setSlot(slots.find((s) => s.label.startsWith("Tomorrow"))?.value ?? slots[0]?.value ?? "");
    }
  }, [open, slots, slot]);

  const picked = slots.find((s) => s.value === slot);
  const courierName = courier === OTHER ? otherName.trim() : (couriers.find((c) => c.id === courier)?.name ?? "");
  const costPesewas = toPesewas(cost);
  const perOrder = runSize > 0 && costPesewas > 0 ? Math.round(costPesewas / runSize) : null;
  const where = location ? `at the ${location} warehouse` : "at the warehouse";

  function submit() {
    if (!courierName || !picked) return;
    setError(null);
    startTransition(async () => {
      const res = await bookLastMile(shipmentId, {
        courier: courierName,
        window: picked.label,
        photo_proof_required: photo,
        order_id: orderId ?? null,
        pickup_window: `${picked.startIso}/${picked.endIso}`,
        quoted_cost: costPesewas > 0 ? (costPesewas / 100).toFixed(2) : undefined,
        notify_buyers: notify,
      });
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      toast.success(`${courierName} booked for ${picked.label.toLowerCase()}`);
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={pending ? () => undefined : onClose}
      size="md"
      hideClose
      title="Book last-mile delivery"
      description={
        orderId
          ? `One order from batch ${shipmentCode}, ${where}.`
          : `${runSize} ${runSize === 1 ? "order" : "orders"} in batch ${shipmentCode} are ${where} and ready to go out.`
      }
      footer={
        <>
          <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button size="desktop" loading={pending} disabled={!courierName || !picked} onClick={submit}>
            Book courier
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <Callout tone="error">{error}</Callout> : null}

        <Field quiet label="Courier">
          {(f) => (
            <Select {...f} value={courier} onChange={(e) => setCourier(e.target.value)}>
              {couriers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.contracted ? `${c.name} · contracted` : c.name}
                </option>
              ))}
              <option value={OTHER}>Other courier…</option>
            </Select>
          )}
        </Field>
        {courier === OTHER ? (
          <Field quiet label="Courier name">
            {(f) => <Input {...f} value={otherName} onChange={(e) => setOtherName(e.target.value)} placeholder="e.g. Glovo" />}
          </Field>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <Field quiet label="Pickup window">
            {(f) => (
              <Select {...f} value={slot} onChange={(e) => setSlot(e.target.value)}>
                {slots.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <ReadOnly label="Orders in this run" value={`${runSize} ${runSize === 1 ? "order" : "orders"}`} />
          <Field quiet label="Quoted cost">
            {(f) => (
              <span className="flex h-input-mobile items-center gap-1.5 rounded-input-sm border border-border bg-surface px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 lg:h-input-desktop">
                <span className="font-mono text-body-lg text-ink">₵</span>
                <input
                  {...f}
                  inputMode="decimal"
                  value={cost}
                  onChange={(e) => setCost(e.target.value.replace(/[^\d.]/g, ""))}
                  placeholder="0"
                  className="min-w-0 flex-1 bg-transparent font-mono text-body-lg text-ink outline-none placeholder:text-muted"
                />
              </span>
            )}
          </Field>
          <ReadOnly label="Cost per order" value={perOrder === null ? "₵ -" : `₵ ${formatPesewasWhole(perOrder)}`} />
        </div>

        <ToggleRow
          checked={notify}
          onCheckedChange={setNotify}
          title="Send each buyer their delivery window"
          hint={
            <>
              Uses the <span className="font-mono">delivery_today</span> template.
            </>
          }
        />
        <ToggleRow checked={photo} onCheckedChange={setPhoto} title="Require photo proof of delivery" />
      </div>
    </Dialog>
  );
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-medium text-label text-secondary-text">{label}</span>
      <div className="flex h-input-mobile items-center rounded-input-sm border border-border bg-surface px-3 font-mono text-body-lg text-ink lg:h-input-desktop">
        {value}
      </div>
    </div>
  );
}
