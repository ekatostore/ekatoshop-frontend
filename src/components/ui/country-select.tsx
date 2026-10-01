"use client";

import "flag-icons/css/flag-icons.min.css";

import { countries } from "countries-list";
import { ChevronDown, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/cn";

/** All countries (ISO-3166-1 alpha-2), sorted by name. Built once at module load. */
const ALL_COUNTRIES = Object.entries(countries)
  .map(([code, c]) => ({ code, name: (c as { name: string }).name }))
  .sort((a, b) => a.name.localeCompare(b.name));

/**
 * Searchable country picker. Shows flag + name + ISO-2 code, and reports the
 * ISO-2 code (what the backend stores). Flags are real SVGs (flag-icons),
 * bundled locally so they render everywhere - including Windows, where flag
 * emoji don't.
 */
export function CountrySelect({
  value,
  onChange,
  placeholder = "Select country",
  invalid,
}: {
  value: string;
  onChange: (code: string) => void;
  placeholder?: string;
  invalid?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = value ? ALL_COUNTRIES.find((c) => c.code === value.toUpperCase()) : undefined;

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_COUNTRIES;
    return ALL_COUNTRIES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q),
    );
  }, [query]);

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
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex h-input-mobile w-full items-center gap-2 rounded-input-sm border bg-surface px-3 text-left lg:h-input-desktop",
          invalid ? "border-callout-error-border" : "border-border",
        )}
      >
        {selected ? <span className={`fi fi-${selected.code.toLowerCase()}`} aria-hidden /> : null}
        <span className={cn("min-w-0 flex-1 truncate text-body", selected ? "text-ink" : "text-muted")}>
          {selected ? `${selected.name} (${selected.code})` : placeholder}
        </span>
        {value ? (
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
        <div className="absolute z-50 mt-1.5 w-full rounded-box border border-border bg-surface p-1 shadow-modal">
          <div className="flex items-center gap-2 border-border-hairline border-b px-2 pb-1.5">
            <Search className="size-4 text-muted" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search countries"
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
                    className="flex w-full items-center gap-2 rounded-input-sm px-2.5 py-2 text-left hover:bg-background-modal"
                  >
                    <span className={`fi fi-${c.code.toLowerCase()}`} aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-body text-ink">{c.name}</span>
                    <span className="font-mono text-caption text-muted">{c.code}</span>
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
