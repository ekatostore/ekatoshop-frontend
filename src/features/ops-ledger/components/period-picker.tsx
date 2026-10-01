"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { DateButton, FilterSelect } from "@/components/ui";

/** "Sep 2026 ▾" - sets ?month= on the current page. */
export function MonthPicker({ value, options }: { value: string; options: { value: string; label: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <FilterSelect
      bare
      label="Period"
      value={value}
      options={options}
      onChange={(e) => {
        const next = new URLSearchParams(params.toString());
        next.set("month", e.target.value);
        router.push(`${pathname}?${next.toString()}`);
      }}
    />
  );
}

/** "14 Sep 2026 ▾" - sets ?date= on the current page. */
export function DayPicker({ value, max }: { value: string; max: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <DateButton
      label="Ledger date"
      value={value}
      max={max}
      onChange={(date) => {
        const next = new URLSearchParams(params.toString());
        next.set("date", date);
        router.push(`${pathname}?${next.toString()}`);
      }}
    />
  );
}
