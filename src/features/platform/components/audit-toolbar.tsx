"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button, FilterSelect, type FilterSelectOption } from "@/components/ui";

import { SYSTEM_ACTOR } from "../audit-format";
import type { AuditActor } from "../types";

/** Filters that carry into the export, in the API's own names. */
const FILTER_PARAMS: Array<[urlKey: string, apiKey: string]> = [
  ["q", "search"],
  ["actor", "actor"],
  ["action", "action"],
  ["target_type", "target_type"],
];

function filenameFrom(disposition: string | null): string {
  const match = disposition?.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  if (match?.[1]) return decodeURIComponent(match[1]);
  return `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
}

/**
 * Header controls for the audit log (design: "Actor: All ▾ · Export").
 * Search is kept from the previous screen - it's how people find a ref.
 * Everything is URL state, so a filtered view can be shared or bookmarked;
 * changing a filter resets to page 1.
 */
export function AuditToolbar({ actors }: { actors: AuditActor[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [term, setTerm] = useState(params.get("q") ?? "");
  const [exporting, setExporting] = useState(false);

  // Back/forward navigation changes the URL under us - keep the box in step.
  useEffect(() => setTerm(params.get("q") ?? ""), [params]);

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  const actorOptions: FilterSelectOption[] = [
    { value: "", label: "All" },
    { value: SYSTEM_ACTOR, label: "System" },
    ...actors.map((a) => ({ value: a.id, label: a.name })),
  ];

  async function exportCsv() {
    const query = new URLSearchParams({ format: "csv" });
    for (const [urlKey, apiKey] of FILTER_PARAMS) {
      const value = params.get(urlKey);
      if (value) query.set(apiKey, value);
    }
    setExporting(true);
    try {
      const response = await fetch(`/api/v1/platform/export/audit/?${query.toString()}`, { headers: { Accept: "text/csv" } });
      if (response.status === 404 || response.status === 405 || response.status === 501) {
        toast.error("Exporting the audit log needs a backend endpoint that isn’t live yet.");
        return;
      }
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { detail?: string } | null;
        toast.error(body?.detail ?? "The export didn’t complete. Try again.");
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filenameFrom(response.headers.get("content-disposition"));
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("The export didn’t complete. Check your connection and try again.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setParam("q", term.trim());
        }}
        className="order-last w-full sm:order-none sm:w-52"
      >
        <label className="flex h-input-mobile items-center gap-2 rounded-input-sm border border-border bg-surface px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 lg:h-input-desktop">
          <Search className="size-4 shrink-0 text-muted" aria-hidden />
          <span className="sr-only">Search the audit log</span>
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search action or ref"
            className="min-w-0 flex-1 bg-transparent text-input-mobile text-ink outline-none placeholder:text-muted lg:text-body"
          />
        </label>
      </form>
      <FilterSelect
        label="Actor"
        value={params.get("actor") ?? ""}
        options={actorOptions}
        onChange={(e) => setParam("actor", e.target.value)}
        className="flex-1 sm:flex-none"
      />
      <Button intent="ghost" size="desktop" loading={exporting} onClick={exportCsv} className="h-input-mobile lg:h-input-desktop">
        Export
      </Button>
    </>
  );
}
