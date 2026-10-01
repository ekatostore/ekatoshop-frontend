"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, DatePicker, Dialog, Field, Input, Select, Spinner } from "@/components/ui";

import { createShipment } from "../actions";
import { poStageLabel } from "../format";
import type { ShipMode } from "../types";

interface PoOption {
  id: string;
  code: string;
  stage: string;
  units: number;
  supplier_name?: string;
  campaign_title?: string;
}

/** Build a shipment from one or more POs. The PO list is searchable (code /
 *  supplier / campaign) and picked with checkboxes; selections persist across
 *  searches so you can assemble a batch from several queries. */
export function CreateShipment() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<ShipMode>("sea");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [eta, setEta] = useState("");
  const [selected, setSelected] = useState<Map<string, string>>(new Map());

  const [poSearch, setPoSearch] = useState("");
  const [pos, setPos] = useState<PoOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const id = setTimeout(() => {
      setLoading(true);
      const url = `/api/v1/fulfillment/purchase-orders/?page=1${poSearch.trim() ? `&search=${encodeURIComponent(poSearch.trim())}` : ""}`;
      fetch(url, { headers: { accept: "application/json" } })
        .then((res) => res.json())
        .then((json: { results?: PoOption[] }) => {
          if (!cancelled) setPos(json.results ?? []);
        })
        .catch(() => {
          if (!cancelled) setPos([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [open, poSearch]);

  function toggle(po: PoOption) {
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(po.id)) next.delete(po.id);
      else next.set(po.id, po.code);
      return next;
    });
  }

  function submit() {
    setError(null);
    if (selected.size === 0) return;
    startTransition(async () => {
      const res = await createShipment({
        mode,
        po_ids: [...selected.keys()],
        route_origin: origin.trim() || undefined,
        route_destination: destination.trim() || undefined,
        eta: eta || null,
      });
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      toast.success("Shipment created");
      router.push(`/ops/fulfillment/shipments/${res.data.id}`);
    });
  }

  return (
    <>
      <Button size="desktop" onClick={() => setOpen(true)}>
        Create shipment
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Create shipment"
        description="Group one or more purchase orders into a shipment."
        footer={
          <>
            <Button intent="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button loading={pending} disabled={selected.size === 0} onClick={submit}>
              Create ({selected.size})
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {error ? <Callout tone="error">{error}</Callout> : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Mode">
              {(f) => (
                <Select {...f} value={mode} onChange={(e) => setMode(e.target.value as ShipMode)}>
                  <option value="sea">Sea</option>
                  <option value="air">Air</option>
                </Select>
              )}
            </Field>
            <Field label="ETA">
              {(f) => <DatePicker {...f} mode="date" value={eta} onChange={(e) => setEta(e.target.value)} />}
            </Field>
            <Field label="Origin">
              {(f) => <Input {...f} value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder="Shenzhen" />}
            </Field>
            <Field label="Destination">
              {(f) => <Input {...f} value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Tema" />}
            </Field>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-medium text-label text-ink">
              Purchase orders {selected.size > 0 ? `· ${selected.size} selected` : ""}
            </span>
            <div className="flex h-input-mobile items-center gap-2 rounded-input-sm border border-border bg-surface px-3 focus-within:border-accent lg:h-input-desktop">
              <Search className="size-4 text-muted" />
              <input
                value={poSearch}
                onChange={(e) => setPoSearch(e.target.value)}
                placeholder="Search PO code, supplier or campaign"
                aria-label="Search purchase orders"
                className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted"
              />
            </div>
            {loading ? (
              <div className="grid place-items-center py-6">
                <Spinner className="size-6 text-muted" />
              </div>
            ) : pos.length === 0 ? (
              <p className="py-2 text-body text-secondary-text">No purchase orders match.</p>
            ) : (
              <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto rounded-box border border-border-hairline p-1">
                {pos.map((po) => (
                  <li key={po.id}>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-input-sm px-2.5 py-2 hover:bg-background-modal">
                      <input type="checkbox" checked={selected.has(po.id)} onChange={() => toggle(po)} className="size-4 accent-accent" />
                      <span className="min-w-0 flex-1">
                        <span className="font-mono text-body text-ink">{po.code}</span>
                        <span className="block truncate text-caption text-secondary-text">
                          {[po.supplier_name, po.campaign_title].filter(Boolean).join(" · ") || poStageLabel(po.stage)} · {po.units} units
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
}
