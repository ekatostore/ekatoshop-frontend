"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { FilterSelect, Select } from "@/components/ui";

function useParamSetter() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return {
    params,
    set: (key: string, value: string) => {
      const next = new URLSearchParams(params.toString());
      if (value && value !== "all") next.set(key, value);
      else next.delete(key);
      router.push(`${pathname}?${next.toString()}`, { scroll: false });
    },
  };
}

/** "Last 90 days ▾" - sets ?window=. */
export function WindowPicker({ value, options }: { value: string; options: readonly { value: string; label: string }[] }) {
  const { set } = useParamSetter();
  return <FilterSelect bare label="Period" value={value} options={[...options]} onChange={(e) => set("window", e.target.value)} />;
}

const SEGMENTS = [
  { key: "channel", label: "Channel", options: [["all", "All"], ["whatsapp", "WhatsApp share"], ["sms", "SMS / push"], ["organic", "Organic / browse"], ["referral", "Referral link"]] },
  { key: "device", label: "Device", options: [["all", "All"], ["android", "Android"], ["ios", "iPhone"], ["web", "Web"]] },
  { key: "buyer", label: "New vs repeat", options: [["all", "All"], ["new", "New buyers"], ["repeat", "Repeat buyers"]] },
  { key: "compare", label: "Compare", options: [["previous", "Previous 30 days"], ["last_year", "Same period last year"], ["none", "No comparison"]] },
] as const;

/** Segment card on a drill-down - each select writes a URL param the report is fetched with. */
export function SegmentFilters() {
  const { params, set } = useParamSetter();
  return (
    <section id="segment" className="scroll-mt-20 rounded-card border border-border-card bg-surface p-4 sm:p-5">
      <h2 className="mb-3 font-bold text-title text-ink">Segment</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SEGMENTS.map((seg) => (
          <label key={seg.key} className="flex flex-col gap-1.5">
            <span className="font-medium text-label text-secondary-text">{seg.label}</span>
            <Select value={params.get(seg.key) ?? seg.options[0][0]} onChange={(e) => set(seg.key, e.target.value === seg.options[0][0] ? "" : e.target.value)}>
              {seg.options.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </label>
        ))}
      </div>
    </section>
  );
}
