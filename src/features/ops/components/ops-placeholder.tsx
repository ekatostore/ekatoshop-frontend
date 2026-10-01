import type { ComponentType } from "react";

import { EmptyState, PageHeader } from "@/components/ui";

/** Placeholder body for console areas whose screens arrive in a later phase. */
export function OpsPlaceholder({
  title,
  phase,
  icon,
  description,
}: {
  title: string;
  phase: string;
  icon?: ComponentType<{ className?: string }>;
  description?: string;
}) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={title} />
      <EmptyState
        icon={icon}
        title={`${title} arrives in ${phase}`}
        description={description ?? "The console shell, nav and access checks are wired; this area is next."}
      />
    </div>
  );
}
