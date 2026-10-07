"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui";
import { ghs } from "@/features/shop/campaign-math";

import { decideApproval, type MoneyApproval } from "../approvals";

const LINK: Record<MoneyApproval["kind"], (a: MoneyApproval) => string> = {
  manual_payment: (a) => `/ops/orders/${a.target_id}`,
  refund: (a) => `/ops/money/refunds/${a.target_id}`,
  store_credit: (a) => `/ops/money/refunds/${a.target_id}`,
};

/** Pending second approvals. You can't approve your own request. */
export function ApprovalsList({ rows, meId }: { rows: MoneyApproval[]; meId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  function decide(a: MoneyApproval, approve: boolean) {
    start(async () => {
      const res = await decideApproval(a.id, approve);
      if (!res.ok) return void toast.error(res.error.detail);
      toast.success(approve ? "Approved - done" : "Rejected");
      router.refresh();
    });
  }
  if (!rows.length) return <p className="py-10 text-center text-body text-secondary-text">Nothing waiting for a second approval.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((a) => {
        const mine = a.requested_by.id === meId;
        return (
          <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-card border border-border-card bg-surface p-4">
            <div className="min-w-0 flex-1">
              <p className="font-bold text-body text-ink">
                {a.kind_label} · <a href={LINK[a.kind](a)} className="font-mono hover:underline">{a.target_ref}</a>
              </p>
              <p className="text-caption text-secondary-text">
                Asked by {a.requested_by.name} · {new Date(a.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
            <span className="font-bold font-mono text-body-lg text-ink tabular-nums">{ghs(Number(a.amount))}</span>
            {a.status === "pending" ? (
              mine ? (
                <span className="text-caption text-muted">Waiting for someone else to approve</span>
              ) : (
                <span className="flex gap-2">
                  <Button intent="ghost" size="desktop" disabled={pending} onClick={() => decide(a, false)}>Reject</Button>
                  <Button intent="primary" size="desktop" loading={pending} onClick={() => decide(a, true)}>Approve</Button>
                </span>
              )
            ) : (
              <span className="text-caption text-secondary-text capitalize">{a.status} by {a.decided_by?.name}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
