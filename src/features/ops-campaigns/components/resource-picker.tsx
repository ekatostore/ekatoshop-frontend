"use client";

import { Check, ChevronDown, ExternalLink, Plus, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Spinner } from "@/components/ui";
import { cn } from "@/lib/cn";

import type { ResourceOption } from "../types";

/**
 * A searchable picker for a catalog resource (product, supplier, category). It
 * searches the given endpoint through the BFF (`?search=`), which attaches the
 * staff cookie - so a large catalog stays usable without loading it all. Value
 * is the selected id; the label is remembered for display.
 */
export function ResourcePicker({
  endpoint,
  mapOption,
  value,
  selectedLabel,
  onSelect,
  placeholder = "Search…",
  invalid,
  createLabel,
  onCreate,
  createHref,
}: {
  endpoint: string;
  mapOption: (raw: Record<string, unknown>) => ResourceOption;
  value: string;
  selectedLabel?: string;
  onSelect: (option: ResourceOption | null) => void;
  placeholder?: string;
  invalid?: boolean;
  /** Optional "create new" row shown in the dropdown. */
  createLabel?: string;
  /** Opens a caller-owned create UI (e.g. a modal). Takes precedence over createHref. */
  onCreate?: () => void;
  /** Link target for creating elsewhere (opens in a new tab so the form is kept). */
  createHref?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<ResourceOption[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const id = setTimeout(async () => {
      setLoading(true);
      try {
        const url = `${endpoint}${endpoint.includes("?") ? "&" : "?"}page=1${query.trim() ? `&search=${encodeURIComponent(query.trim())}` : ""}`;
        const res = await fetch(url, { headers: { accept: "application/json" } });
        const json = (await res.json()) as { results?: Record<string, unknown>[] };
        if (!cancelled) setOptions((json.results ?? []).map(mapOption));
      } catch {
        if (!cancelled) setOptions([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [open, query, endpoint, mapOption]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "flex h-input-mobile w-full items-center gap-2 rounded-input-sm border bg-surface px-3 text-left lg:h-input-desktop",
          invalid ? "border-callout-error-border" : "border-border",
        )}
      >
        <span className={cn("min-w-0 flex-1 truncate text-body", value ? "text-ink" : "text-muted")}>
          {value ? selectedLabel || "Selected" : placeholder}
        </span>
        {value ? (
          <span
            role="button"
            tabIndex={0}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(null);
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
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Type to search"
              className="min-w-0 flex-1 bg-transparent py-1.5 text-body outline-none placeholder:text-muted"
            />
            {loading ? <Spinner className="size-4 text-muted" /> : null}
          </div>
          <ul className="max-h-64 overflow-y-auto py-1">
            {options.length === 0 && !loading ? (
              <li className="px-2.5 py-2 text-caption text-muted">No matches</li>
            ) : (
              options.map((option) => (
                <li key={option.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(option);
                      setOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-input-sm px-2.5 py-2 text-left hover:bg-background-modal"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body text-ink">{option.label}</span>
                      {option.sublabel ? (
                        <span className="block truncate text-caption text-secondary-text">
                          {option.sublabel}
                        </span>
                      ) : null}
                    </span>
                    {option.id === value ? <Check className="size-4 text-accent" /> : null}
                  </button>
                </li>
              ))
            )}
          </ul>
          {createLabel && (onCreate || createHref) ? (
            <div className="border-border-hairline border-t pt-1">
              {onCreate ? (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onCreate();
                  }}
                  className="flex w-full items-center gap-2 rounded-input-sm px-2.5 py-2 text-left text-accent hover:bg-background-modal"
                >
                  <Plus className="size-4" />
                  <span className="text-body">{createLabel}</span>
                </button>
              ) : (
                <a
                  href={createHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center gap-2 rounded-input-sm px-2.5 py-2 text-left text-accent hover:bg-background-modal"
                >
                  <Plus className="size-4" />
                  <span className="text-body">{createLabel}</span>
                  <ExternalLink className="ml-auto size-3.5 text-muted" />
                </a>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
