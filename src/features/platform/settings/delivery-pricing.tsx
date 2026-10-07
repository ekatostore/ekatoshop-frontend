"use client";

import { MapPin, Package, Truck } from "lucide-react";
import type { ReactNode } from "react";

import { AdornedInput, Field } from "@/components/ui";
import { cn } from "@/lib/cn";

import { ChoiceSetting, ToggleSetting } from "./fields";
import { useSettings } from "./settings-shell";

/**
 * Settings -> Money -> Delivery pricing. Delivery = item size x zone (backend:
 * apps/orders/delivery.py, same defaults). A blank price = not delivered there (pickup only).
 * Desktop: a zone x size table. Phone: one card per zone with a 2x2 grid of prices.
 */
type Size = "small" | "medium" | "large" | "xl";
interface Zone { key: string; label: string; towns: string[]; regions: string[] }
type Rates = Record<string, Partial<Record<Size, number | null>>>;

const SIZES: { key: Size; label: string; hint: string }[] = [
  { key: "small", label: "Small", hint: "Phones, accessories" },
  { key: "medium", label: "Medium", hint: "Laptops, small appliances" },
  { key: "large", label: "Large", hint: "Fridges, sofas, big TVs" },
  { key: "xl", label: "Extra large", hint: "Tricycles, motorbikes" },
];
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
const DEFAULT_PICKUP = { region: "Greater Accra", location: "Ekatostore warehouse, Spintex, Accra - we'll text you the exact address and opening hours." };

function Section({ icon, title, description, children }: { icon: ReactNode; title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-border-hairline border-t pt-5 first:border-t-0 first:pt-0">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-background-modal text-secondary-text" aria-hidden>
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="font-bold text-body text-ink">{title}</h3>
          {description ? <p className="mt-0.5 text-caption text-secondary-text">{description}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

const num = (raw: string) => {
  const v = raw.replace(/[^\d.]/g, "");
  return v === "" ? null : Number(v);
};

export function DeliveryPricing() {
  const s = useSettings();
  const zones = s.get<Zone[] | null>("money", "delivery_zones") ?? DEFAULT_ZONES;
  const rates = s.get<Rates | null>("money", "delivery_rates") ?? DEFAULT_RATES;
  const extra = { ...DEFAULT_EXTRA, ...(s.get<Record<Size, number | "full"> | null>("money", "delivery_extra_unit") ?? {}) };
  const pickup = { ...DEFAULT_PICKUP, ...(s.get<typeof DEFAULT_PICKUP | null>("money", "pickup") ?? {}) };
  const pickupOn = Boolean(s.get<boolean>("money", "warehouse_pickup_enabled"));

  const setRate = (zone: string, size: Size, v: number | null) =>
    s.set("money", "delivery_rates", { ...rates, [zone]: { ...rates[zone], [size]: v } });

  return (
    <div className="flex flex-col gap-6">
      <Section
        icon={<Truck className="size-4" />}
        title="Prices by zone and item size"
        description={<>Each product’s size comes from its category (or the product). Leave a price empty to make that size <b>pickup only</b> in that zone.</>}
      >
        {/* Column headings - desktop only (phones label each price instead) */}
        <div role="table" aria-label="Delivery prices" className="flex flex-col">
          <div role="row" className="hidden gap-3 border-border-hairline border-b pb-2 md:grid md:grid-cols-[minmax(9rem,1.2fr)_repeat(4,minmax(0,1fr))]">
            <span role="columnheader" className="font-semibold text-caption text-secondary-text">Zone</span>
            {SIZES.map((z) => (
              <span key={z.key} role="columnheader" className="flex flex-col">
                <span className="font-semibold text-caption text-ink">{z.label}</span>
                <span className="text-[11px] text-muted">{z.hint}</span>
              </span>
            ))}
          </div>
          {zones.map((zone) => (
            <div
              key={zone.key}
              role="row"
              className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-card border border-border-card p-3 not-first:mt-3 md:grid-cols-[minmax(9rem,1.2fr)_repeat(4,minmax(0,1fr))] md:items-center md:rounded-none md:border-0 md:border-border-hairline md:border-b md:px-0 md:py-2.5 md:not-first:mt-0"
            >
              <span role="rowheader" className="col-span-2 font-semibold text-body text-ink md:col-span-1">
                {zone.label}
              </span>
              {SIZES.map((size) => {
                const v = rates[zone.key]?.[size.key];
                const shown = v === null || v === undefined ? "" : String(v);
                return (
                  <label key={size.key} role="cell" className="flex min-w-0 flex-col gap-1">
                    <span className="text-caption text-secondary-text md:sr-only">{size.label}</span>
                    <AdornedInput
                      inputMode="decimal"
                      prefix="₵"
                      aria-label={`${zone.label}, ${size.label}`}
                      disabled={!s.canEdit}
                      defaultValue={shown}
                      key={`${zone.key}-${size.key}-${shown}`}
                      placeholder="Pickup only"
                      className={cn(!shown && "text-muted")}
                      onBlur={(e) => {
                        const n = num(e.target.value);
                        if (String(n ?? "") !== shown) setRate(zone.key, size.key, n);
                      }}
                    />
                  </label>
                );
              })}
            </div>
          ))}
        </div>
      </Section>

      <Section icon={<Package className="size-4" />} title="More than one item" description="Large and extra-large items are charged the full fee for each one - each takes its own space in the van.">
        <div className="grid gap-3 sm:grid-cols-2 lg:max-w-xl">
          {(["small", "medium"] as const).map((size) => (
            <Field key={size} quiet label={`Each extra ${size} item adds`}>
              {(f) => (
                <AdornedInput
                  {...f}
                  inputMode="decimal"
                  prefix="₵"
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
        <div className="lg:max-w-xl">
          <ChoiceSetting group="money" k="free_delivery_over" label="Free delivery on orders over" hint="Small and medium items only." />
        </div>
      </Section>

      <Section icon={<MapPin className="size-4" />} title="Warehouse pickup" description="Buyers collect for free. Extra-large items are pickup only.">
        <ToggleSetting
          group="money"
          k="warehouse_pickup_enabled"
          title="Let buyers collect from the warehouse"
          hint={pickupOn ? "On - free pickup is offered at checkout." : "Off - extra-large items can’t be ordered until pickup is on."}
        />
        <Field quiet label="What buyers see at checkout">
          {(f) => (
            <AdornedInput
              {...f}
              disabled={!s.canEdit || !pickupOn}
              defaultValue={pickup.location}
              key={pickup.location}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== pickup.location) s.set("money", "pickup", { ...pickup, location: v });
              }}
            />
          )}
        </Field>
      </Section>

      <details className="group rounded-card border border-border-card">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
          <span>
            <span className="block font-bold text-body text-ink">Towns in each zone</span>
            <span className="block text-caption text-secondary-text">Matched on the buyer’s town or area; first match wins. A region alone (“Greater Accra”) counts as Accra outskirts.</span>
          </span>
          <span className="shrink-0 text-caption text-accent group-open:hidden">Edit</span>
          <span className="hidden shrink-0 text-caption text-accent group-open:inline">Close</span>
        </summary>
        <div className="grid gap-4 border-border-hairline border-t p-4 md:grid-cols-2">
          {zones.slice(0, -1).map((zone) => (
            <Field key={zone.key} quiet label={`${zone.label} · ${zone.towns.length} towns`} hint="Separate towns with commas.">
              {(f) => (
                <textarea
                  {...f}
                  rows={5}
                  disabled={!s.canEdit}
                  defaultValue={zone.towns.join(", ")}
                  key={zone.towns.join(",")}
                  className="w-full resize-y rounded-input border border-border-card bg-surface px-3 py-2 text-body text-ink leading-6"
                  onBlur={(e) => {
                    const towns = e.target.value.split(",").map((t) => t.trim()).filter(Boolean);
                    if (towns.join(",") !== zone.towns.join(",")) s.set("money", "delivery_zones", zones.map((x) => (x.key === zone.key ? { ...x, towns } : x)));
                  }}
                />
              )}
            </Field>
          ))}
          <p className="text-caption text-secondary-text md:col-span-2">
            <b>Rest of Ghana</b> covers every town not listed above.
          </p>
        </div>
      </details>
    </div>
  );
}
