"use client";

import "flag-icons/css/flag-icons.min.css";

import { countries } from "countries-list";
import { getCountryCallingCode, isSupportedCountry } from "libphonenumber-js";
import { ChevronDown, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/cn";

/** All countries (ISO-3166-1 alpha-2), sorted by name. Built once at module load. */
const ALL_COUNTRIES = Object.entries(countries)
  .map(([code, c]) => ({ code, name: (c as { name: string }).name }))
  .sort((a, b) => a.name.localeCompare(b.name));

/** "+233" for a country code (empty if it has no dialling code). */
export function dialCode(code: string): string {
  const c = code.toUpperCase();
  return isSupportedCountry(c) ? `+${getCountryCallingCode(c)}` : "";
}

/** A country's English name (countries-list), or the code. */
export function countryName(code: string): string {
  return ALL_COUNTRIES.find((c) => c.code === code.toUpperCase())?.name ?? code.toUpperCase();
}

/** A flag image (flag-icons SVG - renders on Windows too, unlike flag emoji). */
export function Flag({ code, className }: { code: string; className?: string }) {
  return <span className={cn(`fi fi-${code.toLowerCase()} shrink-0 rounded-[2px]`, className)} aria-hidden />;
}

/**
 * Searchable country picker. Shows flag + name + ISO-2 code, and reports the
 * ISO-2 code (what the backend stores). Flags are real SVGs (flag-icons),
 * bundled locally so they render everywhere - including Windows, where flag
 * emoji don't.
 *  - options: only these countries, in this order (default: all, A-Z)
 *  - showDial: show "+233" instead of the ISO code (and search by it)
 *  - compact: a narrow trigger (flag + dial code) beside a phone number
 *  - clearable: offer the "x" (default true; a phone field always needs a country)
 */
export function CountrySelect({
  value,
  onChange,
  placeholder = "Select country",
  invalid,
  options,
  showDial = false,
  compact = false,
  clearable = true,
  ariaLabel = "Country",
  disabled = false,
}: {
  value: string;
  onChange: (code: string) => void;
  placeholder?: string;
  invalid?: boolean;
  options?: string[];
  showDial?: boolean;
  compact?: boolean;
  clearable?: boolean;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const list = useMemo(
    () =>
      options
        ? options.map((o) => ALL_COUNTRIES.find((c) => c.code === o.toUpperCase())).filter((c): c is (typeof ALL_COUNTRIES)[number] => Boolean(c))
        : ALL_COUNTRIES,
    [options],
  );
  const selected = value ? ALL_COUNTRIES.find((c) => c.code === value.toUpperCase()) : undefined;

  const results = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\+/, "");
    if (!q) return list;
    return list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || (showDial && dialCode(c.code).slice(1).startsWith(q)),
    );
  }, [query, list, showDial]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={compact && selected ? `${ariaLabel}: ${selected.name} ${dialCode(selected.code)}` : undefined}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex h-input-mobile items-center gap-2 rounded-input-sm border bg-surface px-3 text-left transition-colors focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/25 focus-visible:outline-none disabled:opacity-60 lg:h-input-desktop",
          compact ? "w-[6.75rem] shrink-0 px-2.5" : "w-full",
          invalid ? "border-callout-error-border" : "border-border",
          open && !invalid && "border-accent ring-2 ring-accent/25",
        )}
      >
        {selected ? <Flag code={selected.code} /> : null}
        <span className={cn("min-w-0 flex-1 truncate text-body", compact && "font-mono", selected ? "text-ink" : "text-muted")}>
          {selected ? (compact ? dialCode(selected.code) : `${selected.name} (${selected.code})`) : placeholder}
        </span>
        {value && clearable ? (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            className="text-muted hover:text-ink"
            aria-label="Clear"
          >
            <X className="size-4" />
          </span>
        ) : (
          <ChevronDown className="size-4 text-muted" />
        )}
      </button>

      {open ? (
        <div role="listbox" aria-label={ariaLabel} className={cn("absolute left-0 z-50 mt-1.5 rounded-box border border-border bg-surface p-1 shadow-modal", compact ? "w-72 max-w-[calc(100vw-2rem)]" : "w-full")}>
          <div className="flex items-center gap-2 border-border-hairline border-b px-2 pb-1.5">
            <Search className="size-4 text-muted" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={showDial ? "Search country or code" : "Search countries"}
              className="min-w-0 flex-1 bg-transparent py-1.5 text-body outline-none placeholder:text-muted"
            />
          </div>
          <ul className="max-h-64 overflow-y-auto py-1">
            {results.length === 0 ? (
              <li className="px-2.5 py-2 text-caption text-muted">No matches</li>
            ) : (
              results.map((c) => (
                <li key={c.code}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(c.code);
                      setOpen(false);
                      setQuery("");
                    }}
                    role="option"
                    aria-selected={c.code === selected?.code}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-input-sm px-2.5 py-2 text-left hover:bg-background-modal",
                      c.code === selected?.code && "bg-background-modal",
                    )}
                  >
                    <Flag code={c.code} />
                    <span className="min-w-0 flex-1 truncate text-body text-ink">{c.name}</span>
                    <span className="font-mono text-caption text-muted">{showDial ? dialCode(c.code) : c.code}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
