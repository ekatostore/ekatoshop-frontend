import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Tinted note with a round "i" / "!" mark - the callouts in the settings and admin designs. */
export function InfoNote({ tone = "info", children, className }: { tone?: "info" | "warn" | "good"; children: ReactNode; className?: string }) {
  const cls =
    tone === "warn"
      ? "border-callout-warn-border bg-callout-warn text-callout-warn-fg"
      : tone === "good"
        ? "border-callout-success-border bg-callout-success text-callout-success-fg"
        : "border-callout-info-border bg-callout-info text-callout-info-fg";
  return (
    <div className={cn("flex items-start gap-2.5 rounded-box border px-3.5 py-3 text-body", cls, className)}>
      <span aria-hidden className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-current font-bold text-[10px]">
        {tone === "warn" ? "!" : "i"}
      </span>
      <div>{children}</div>
    </div>
  );
}
