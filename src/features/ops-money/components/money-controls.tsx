"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { Select, Tabs } from "@/components/ui";

const REFUND_STATUS = ["queued", "processing", "completed", "failed"];
const TRANSFER_STATUS = ["pending", "success", "failed", "reversed"];

export function MoneyControls({ tab }: { tab: "refunds" | "transfers" }) {
  const router = useRouter();
  const params = useSearchParams();
  const statuses = tab === "refunds" ? REFUND_STATUS : TRANSFER_STATUS;
  const status = params.get("status") ?? "";

  function setStatus(value: string) {
    const next = new URLSearchParams();
    next.set("tab", tab);
    if (value) next.set("status", value);
    router.push(`/ops/money?${next.toString()}`);
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <Tabs
        tabs={[
          { value: "refunds", label: "Refunds" },
          { value: "transfers", label: "Transfers" },
        ]}
        value={tab}
        onValueChange={(value) => router.push(`/ops/money?tab=${value}`)}
      />
      <div className="w-full sm:w-44">
        <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {statuses.map((value) => (
            <option key={value} value={value} className="capitalize">
              {value}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}
