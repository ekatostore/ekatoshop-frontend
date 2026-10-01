import { cn } from "@/lib/cn";

import type { HomeContent } from "../content";
import { CARD, Section, SectionHeader } from "./ui";

/**
 * Feature matrix without rules: rows are spaced, the group-buy column is a
 * tinted band with rounded ends, and row labels stay put when phones scroll it.
 */
export function Compare({ compare }: { compare: HomeContent["compare"] }) {
  const ours = compare.columns.length - 1;
  const last = compare.rows.length - 1;
  return (
    <Section labelledBy="compare-title">
      <SectionHeader label={compare.label} id="compare-title" title={compare.heading} lead={compare.lead} />
      <div className={cn(CARD, "mt-12 overflow-x-auto p-2 sm:p-3")}>
        <table className="w-full min-w-[42rem] border-separate border-spacing-0 text-left">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-[1] w-[22%] bg-home-surface px-4 py-4">
                <span className="sr-only">Compare</span>
              </th>
              {compare.columns.map((c, i) => (
                <th key={c} scope="col" className={cn("px-4 py-4 font-medium text-mkt-small", i === ours ? "rounded-t-xl bg-home-accent-soft text-home-accent" : "text-home-muted")}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {compare.rows.map((row, r) => (
              <tr key={row.label}>
                <th scope="row" className="sticky left-0 z-[1] bg-home-surface px-4 py-3.5 align-top font-mono font-normal text-home-subtle text-mkt-meta uppercase tracking-[0.1em]">
                  {row.label}
                </th>
                {row.values.map((v, i) => (
                  <td
                    key={`${row.label}-${i}`}
                    className={cn("px-4 py-3.5 align-top text-mkt-small", i === ours ? cn("bg-home-accent-soft font-medium text-home-fg", r === last && "rounded-b-xl") : "text-home-muted")}
                  >
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
