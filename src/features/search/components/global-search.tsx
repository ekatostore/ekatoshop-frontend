"use client";

import { ArrowRight, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { Avatar, Pill, Spinner } from "@/components/ui";
import { rawJson } from "@/lib/api/raw";
import { cn } from "@/lib/cn";
import { useUiStore } from "@/stores";

import { federatedSearch } from "../fallback";
import { GROUP_LABELS, type SearchHit, type SearchResults } from "../types";

/**
 * One search box across customers, orders, transactions, campaigns, SKUs,
 * suppliers, POs and waybills - how support answers "where is my money".
 *
 * Opens on ⌘K / Ctrl-K or the header button (both through the UI store),
 * closes on Esc or a backdrop click. ↑ ↓ walk the flattened results and Enter
 * opens the highlighted one.
 *
 * Data: GET /api/v1/ops/search/?q= (not live yet - see the API gaps). Until it
 * answers, the box falls back to a federated search over the existing list
 * endpoints, and stops trying the missing one for the rest of the session.
 */
let unifiedEndpointMissing = false;

async function runSearch(q: string, signal: AbortSignal): Promise<SearchResults> {
  if (!unifiedEndpointMissing) {
    try {
      return await rawJson<SearchResults>("/api/v1/ops/search/", { query: { q }, signal });
    } catch (error) {
      if (signal.aborted) throw error;
      if (error instanceof Error && /^(404|405|501)\b/.test(error.message)) unifiedEndpointMissing = true;
    }
  }
  return federatedSearch(q, signal);
}

const META_TONE = { good: "text-signal-good", bad: "text-signal-bad", neutral: "text-secondary-text" } as const;

export function GlobalSearch() {
  const router = useRouter();
  const open = useUiStore((s) => s.commandOpen);
  const toggle = useUiStore((s) => s.toggleCommand);

  const [term, setTerm] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  /* ⌘K / Ctrl-K anywhere in the console, Esc to dismiss. */
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        toggle();
      }
      if (event.key === "Escape") toggle(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
    else {
      setTerm("");
      setResults(null);
      setCursor(0);
    }
  }, [open]);

  /* Debounced query. Two characters is the floor - one letter matches half the book. */
  useEffect(() => {
    if (!open) return;
    const query = term.trim();
    if (query.length < 2) {
      setResults(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await runSearch(query, controller.signal);
        if (!controller.signal.aborted) {
          setResults(data);
          setCursor(0);
        }
      } catch {
        if (!controller.signal.aborted) setResults({ groups: [] });
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 220);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [term, open]);

  const flat = useMemo(
    () => (results?.groups ?? []).flatMap((group) => group.hits.map((hit) => hit.href)),
    [results],
  );

  function go(href: string) {
    toggle(false);
    router.push(href);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((c) => Math.min(c + 1, Math.max(flat.length - 1, 0)));
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    }
    if (event.key === "Enter" && flat[cursor]) go(flat[cursor]);
  }

  if (!open) return null;

  let index = -1;
  const query = term.trim();

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[8vh]">
      <div className="fixed inset-0 bg-ink/40" onClick={() => toggle(false)} aria-hidden />
      <div
        role="dialog"
        aria-modal
        aria-label="Search everything"
        className="relative flex max-h-[80vh] w-full max-w-[600px] flex-col overflow-hidden rounded-modal bg-background-desktop shadow-modal"
      >
        <div className="border-border-hairline border-b bg-surface p-4 sm:p-5">
          <label className="flex h-12 items-center gap-2.5 rounded-btn-desktop border-2 border-accent bg-surface px-3.5">
            <Search className="size-4 shrink-0 text-ink" aria-hidden />
            <input
              ref={inputRef}
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Phone, order code, MoMo reference, SKU, waybill"
              aria-label="Search everything"
              aria-controls="global-search-results"
              className="min-w-0 flex-1 bg-transparent font-mono text-body-lg text-ink outline-none placeholder:font-sans placeholder:text-muted"
            />
            {loading ? <Spinner className="size-4" /> : null}
            <button
              type="button"
              onClick={() => toggle(false)}
              className="font-mono text-caption text-muted hover:text-ink"
              aria-label="Close search"
            >
              esc
            </button>
          </label>
        </div>

        <div id="global-search-results" className="flex flex-col gap-4 overflow-y-auto p-4 sm:p-5">
          {results && results.groups.length === 0 && !loading ? (
            <p className="text-body text-secondary-text">
              Nothing matches “{query}”. Try the full phone number or an order code like KG-10472.
            </p>
          ) : null}

          {(results?.groups ?? []).map((group) => (
            <section key={group.group} aria-label={GROUP_LABELS[group.group] ?? group.label}>
              <h3 className="type-table-head mb-2 text-muted">
                {GROUP_LABELS[group.group] ?? group.label} · {group.total}
              </h3>
              <ul className="overflow-hidden rounded-card border border-border-card bg-surface">
                {group.hits.map((hit) => {
                  index += 1;
                  const active = index === cursor;
                  return (
                    <li key={`${group.group}-${hit.id}`} className="border-border-hairline border-b last:border-0">
                      <button
                        type="button"
                        onMouseEnter={() => setCursor(flat.indexOf(hit.href))}
                        onClick={() => go(hit.href)}
                        className={cn(
                          "flex w-full items-center gap-3 px-4 text-left",
                          group.group === "customers" ? "py-3" : "py-2.5",
                          active ? "bg-accent/5" : "hover:bg-table-head",
                        )}
                      >
                        <HitBody hit={hit} isCustomer={group.group === "customers"} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          <p className="text-caption text-muted">
            {query.length < 2
              ? "Search customers, orders and transactions by phone number, order code or MoMo reference."
              : "Search also covers campaigns, SKUs, suppliers, POs and shipment references."}
          </p>
        </div>
      </div>
    </div>
  );
}

function HitBody({ hit, isCustomer }: { hit: SearchHit; isCustomer: boolean }) {
  if (isCustomer) {
    return (
      <>
        <Avatar name={hit.title} src={hit.avatar_url} className="bg-primary text-primary-foreground" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold text-body-lg text-ink">{hit.title}</span>
          {hit.subtitle ? (
            <span className="block truncate font-mono text-body-sm text-secondary-text">{hit.subtitle}</span>
          ) : null}
        </span>
        <ArrowRight className="size-4 shrink-0 text-secondary-text" aria-hidden />
      </>
    );
  }
  // Short codes (KG-10002, PO-0488, a SKU) get their own column. Long ones (payment
  // references like "eks_ba30234b2208…") would spill into the title, so they go on
  // their own line under it instead.
  const longCode = (hit.code?.length ?? 0) > CODE_COLUMN_CHARS;
  return (
    <>
      {hit.code && !longCode ? (
        <span title={hit.code} className="w-24 shrink-0 truncate font-mono text-body-sm text-secondary-text">
          {hit.code}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body text-ink">{hit.title}</span>
        {hit.subtitle ? <span className="block truncate text-caption text-muted">{hit.subtitle}</span> : null}
        {longCode ? (
          <span title={hit.code} className="block truncate font-mono text-caption text-secondary-text">
            {hit.code}
          </span>
        ) : null}
      </span>
      {hit.status ? (
        <Pill tone={hit.status_tone ?? "neutral"} className="shrink-0 rounded-input-sm px-1.5 font-semibold">
          {sentenceCase(hit.status)}
        </Pill>
      ) : null}
      {hit.meta ? (
        <span className={cn("shrink-0 font-mono text-body-sm", META_TONE[hit.meta_tone ?? "neutral"])}>{hit.meta}</span>
      ) : null}
    </>
  );
}

/** Codes longer than this don't fit the 6rem code column (≈ 12 mono characters). */
const CODE_COLUMN_CHARS = 12;

/** "Awaiting Payment" / "awaiting payment" → "Awaiting payment", like pills elsewhere. */
function sentenceCase(s: string): string {
  const t = s.trim().toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}
