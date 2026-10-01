import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export interface DataRow {
  label: ReactNode;
  value: ReactNode;
}

/** Label/value rows - order summaries, detail panels, receipts. */
export function DataList({ rows, className }: { rows: DataRow[]; className?: string }) {
  return (
    <dl className={cn("flex flex-col", className)}>
      {rows.map((row, index) => (
        <div
          key={index}
          className="flex items-baseline justify-between gap-4 border-border-hairline border-b py-2 last:border-0"
        >
          <dt className="text-body text-secondary-text">{row.label}</dt>
          <dd className="text-right font-medium text-body text-ink">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
