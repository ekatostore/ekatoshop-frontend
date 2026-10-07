"use client";

import { Field, Input } from "@/components/ui";

import { useSettings } from "./settings-shell";

/**
 * Delivery = item size x zone (backend: apps/orders/delivery.py, same defaults). A blank price
 * means that size isn't delivered to that zone (warehouse pickup only). Saved per table.
 */
type Size = "small" | "medium" | "large" | "xl";
interface Zone { key: string; label: string; towns: string[]; regions: string[] }
type Rates = Record<string, Partial<Record<Size, number | null>>>;

const SIZES: [Size, string][] = [["small", "Small"], ["medium", "Medium"], ["large", "Large"], ["xl", "Extra large"]];
const DEFAULT_ZONES: Zone[] = [
  { key: "central_accra", label: "Central Accra", regions: [], towns: ["Accra", "Osu", "Labone", "Cantonments", "Airport", "East Legon", "Legon", "Madina", "Adenta", "Spintex", "Dansoman", "Kaneshie", "Achimota", "Lapaz", "Dzorwulu", "Tesano", "Teshie", "Nungua", "Haatso", "Dome", "Kwabenya", "Abelemkpe", "Roman Ridge", "Ridge", "Asylum Down", "Adabraka", "Kokomlemle", "Lartebiokorshie", "Korle Bu", "Mamprobi", "Odorkor", "Abeka", "Darkuman", "Kasoa Road", "North Kaneshie", "Taifa", "Ofankor", "Sakumono", "Lashibi"] },
  { key: "accra_outskirts", label: "Accra outskirts", regions: ["Greater Accra"], towns: ["Kasoa", "Tema", "Ashaiman", "Dodowa", "Amasaman", "Pokuase", "Prampram", "Ada", "Afienya", "Oyarifa", "Ashongman", "Weija", "Ngleshie Amanfro"] },
  { key: "kumasi", label: "Kumasi", regions: [], towns: ["Kumasi", "Ejisu", "Suame", "Tafo", "Bantama", "Asokwa", "Ahodwo", "Santasi", "Kwadaso", "Adum", "Abuakwa", "Atonsu"] },
  { key: "regional_capitals", label: "Regional capitals", regions: [], towns: ["Takoradi", "Sekondi", "Cape Coast", "Koforidua", "Ho", "Tamale", "Sunyani", "Bolgatanga", "Wa", "Techiman", "Dambai", "Goaso", "Nalerigu", "Damongo", "Sefwi Wiawso", "Obuasi"] },
  { key: "rest", label: "Rest of Ghana", regions: [], towns: [] },
];
const DEFAULT_RATES: Rates = {
  central_accra: { small: 35, medium: 60, large: 200, xl: null },
  accra_outskirts: { small: 50, medium: 90, large: 300, xl: null },
  kumasi: { small: 70, medium: 120, large: 450, xl: null },
  regional_capitals: { small: 80, medium: 140, large: 550, xl: null },
  rest: { small: 100, medium: 180, large: 700, xl: null },
};
const DEFAULT_EXTRA: Record<Size, number | "full"> = { small: 10, medium: 30, large: "full", xl: "full" };
const DEFAULT_PICKUP = { enabled: true, region: "Greater Accra", location: "Ekatostore warehouse, Accra - we'll text you the address and opening hours." };

export function DeliveryPricing() {
  const s = useSettings();
  const zones = s.get<Zone[] | null>("money", "delivery_zones") ?? DEFAULT_ZONES;
  const rates = s.get<Rates | null>("money", "delivery_rates") ?? DEFAULT_RATES;
  const extra = { ...DEFAULT_EXTRA, ...(s.get<Record<Size, number | "full"> | null>("money", "delivery_extra_unit") ?? {}) };
  const pickup = { ...DEFAULT_PICKUP, ...(s.get<typeof DEFAULT_PICKUP | null>("money", "pickup") ?? {}) };
  const num = (raw: string) => {
    const v = raw.replace(/[^\d.]/g, "");
    return v === "" ? null : Number(v);
  };
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-secondary-text">
        Delivery is priced by <b>item size</b> (set on each category, or a product) and <b>zone</b> (from the customer’s town). Leave a price blank for “warehouse pickup only”.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-body">
          <thead>
            <tr className="text-left text-caption text-secondary-text">
              <th className="py-1 pr-2 font-semibold">Zone</th>
              {SIZES.map(([k, l]) => <th key={k} className="px-1 py-1 font-semibold">{l} (GHS)</th>)}
            </tr>
          </thead>
          <tbody>
            {zones.map((z) => (
              <tr key={z.key} className="border-border-hairline border-t">
                <td className="py-2 pr-2 font-semibold text-ink">{z.label}</td>
                {SIZES.map(([size]) => {
                  const v = rates[z.key]?.[size];
                  const shown = v === null || v === undefined ? "" : String(v);
                  return (
                    <td key={size} className="px-1 py-1.5">
                      <Input
                        inputMode="decimal"
                        aria-label={`${z.label} ${size}`}
                        disabled={!s.canEdit}
                        defaultValue={shown}
                        key={`${z.key}-${size}-${shown}`}
                        placeholder="Pickup only"
                        className="h-9 w-24"
                        onBlur={(e) => {
                          const n = num(e.target.value);
                          if (String(n ?? "") === shown) return;
                          s.set("money", "delivery_rates", { ...rates, [z.key]: { ...rates[z.key], [size]: n } });
                        }}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {(["small", "medium"] as const).map((size) => (
          <Field key={size} quiet label={`Each extra ${size} item adds (GHS)`} hint="Large and extra-large: the full fee for each item.">
            {(f) => (
              <Input
                {...f}
                inputMode="decimal"
                disabled={!s.canEdit}
                defaultValue={String(extra[size])}
                key={String(extra[size])}
                onBlur={(e) => {
                  const n = num(e.target.value);
                  if (n !== null && n !== extra[size]) s.set("money", "delivery_extra_unit", { ...extra, [size]: n });
                }}
              />
            )}
          </Field>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-body text-ink">
          <input type="checkbox" checked={pickup.enabled} disabled={!s.canEdit} onChange={(e) => s.set("money", "pickup", { ...pickup, enabled: e.target.checked })} />
          Offer free warehouse pickup (extra-large items are pickup only)
        </label>
        <Field quiet label="Pickup location (shown at checkout)">
          {(f) => (
            <Input {...f} disabled={!s.canEdit} defaultValue={pickup.location} key={pickup.location}
              onBlur={(e) => e.target.value.trim() !== pickup.location && s.set("money", "pickup", { ...pickup, location: e.target.value.trim() })} />
          )}
        </Field>
      </div>

      <details className="rounded-box border border-border-card p-3">
        <summary className="cursor-pointer font-semibold text-body text-ink">Towns in each zone</summary>
        <p className="mt-1 text-caption text-secondary-text">Matched on the customer’s town and area (first zone that matches). A region only (e.g. “Greater Accra”) counts as Accra outskirts; anything else falls to the last zone.</p>
        <div className="mt-2 flex flex-col gap-3">
          {zones.slice(0, -1).map((z) => (
            <Field key={z.key} quiet label={z.label}>
              {(f) => (
                <textarea
                  {...f}
                  rows={2}
                  disabled={!s.canEdit}
                  defaultValue={z.towns.join(", ")}
                  key={z.towns.join(",")}
                  className="w-full rounded-input border border-border-card bg-surface px-3 py-2 text-body text-ink"
                  onBlur={(e) => {
                    const towns = e.target.value.split(",").map((t) => t.trim()).filter(Boolean);
                    if (towns.join(",") !== z.towns.join(",")) s.set("money", "delivery_zones", zones.map((x) => (x.key === z.key ? { ...x, towns } : x)));
                  }}
                />
              )}
            </Field>
          ))}
        </div>
      </details>
    </div>
  );
}
