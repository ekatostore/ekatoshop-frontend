"use client";

import { format, parseISO } from "date-fns";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { cn } from "@/lib/cn";

import type { PurchaseOrder } from "../types";
import { ConfirmDepositDialog } from "./confirm-deposit-dialog";

type StepState = "done" | "current" | "todo";

interface Step {
  title: string;
  sub: string;
  state: StepState;
}

const ORDER = ["issued", "deposit_sent", "deposit_confirmed", "in_production", "shipped", "received"] as const;
const at = (stage: PurchaseOrder["stage"]) => ORDER.indexOf(stage);

function steps(po: PurchaseOrder, lead: string | null): Step[] {
  const i = at(po.stage);
  const pct = po.deposit_pct ? `${Number(po.deposit_pct)}%` : "Deposit";
  const deposit = po.payments.find((p) => p.kind === "deposit");
  const balance = po.payments.find((p) => p.kind === "balance");
  return [
    { title: "PO issued", sub: format(parseISO(po.issued_at), "d MMM HH:mm"), state: "done" },
    {
      title: i >= at("deposit_confirmed") ? `${pct} deposit confirmed` : i === at("deposit_sent") ? `${pct} deposit sent` : `${pct} deposit`,
      sub:
        i >= at("deposit_confirmed")
          ? deposit
            ? `paid ${format(parseISO(deposit.paid_at), "d MMM")}`
            : "confirmed"
          : i === at("deposit_sent")
            ? "awaiting confirmation"
            : "not sent yet",
      state: i >= at("deposit_confirmed") ? "done" : i === at("deposit_sent") ? "current" : "todo",
    },
    {
      title: "Production",
      sub: i >= at("shipped") ? "done" : lead ? `est. ${lead}` : "with the supplier",
      state: i >= at("shipped") ? "done" : i >= at("deposit_confirmed") ? "current" : "todo",
    },
    {
      title: "Balance + shipping",
      sub:
        i >= at("received")
          ? "received"
          : i === at("shipped")
            ? po.shipment_code
              ? `on ${po.shipment_code}${balance ? " · balance paid" : ""}`
              : "shipped"
            : "on BL issue",
      state: i >= at("received") ? "done" : i === at("shipped") ? "current" : "todo",
    },
  ];
}

const DOT: Record<StepState, string> = {
  done: "border-signal-good bg-signal-good",
  current: "border-signal-warn bg-signal-warn",
  todo: "border-border bg-surface",
};
const TITLE: Record<StepState, string> = { done: "text-ink", current: "text-signal-urgent", todo: "text-muted" };

/**
 * The selected PO, as the board's right-hand panel (wireframe 17): stage
 * timeline plus "Mark deposit confirmed" (money guard) and the PO document.
 */
export function PoDetailPanel({
  po,
  leadTime,
  canMoney,
  canAdvance,
}: {
  po: PurchaseOrder;
  /** "18–24 days" from the supplier, when known. */
  leadTime: string | null;
  canMoney: boolean;
  canAdvance: boolean;
}) {
  const [dialog, setDialog] = useState<"deposit" | "balance" | null>(null);
  const list = steps(po, leadTime);
  const needsDeposit = po.stage === "issued" || po.stage === "deposit_sent";
  const needsBalance = (po.stage === "in_production" || po.stage === "shipped") && !po.payments.some((p) => p.kind === "balance");

  return (
    <aside id="po-detail" className="flex scroll-mt-20 flex-col gap-4 rounded-card border border-border-card bg-surface p-5 lg:sticky lg:top-20">
      <div>
        <h2 className="font-bold text-title-lg text-ink">
          <Link href={`/ops/fulfillment/purchase-orders/${po.id}`} className="hover:underline">
            {po.code} detail
          </Link>
        </h2>
        <p className="font-mono text-caption text-secondary-text">
          Issued {format(parseISO(po.issued_at), "d MMM")} · {po.units} units
        </p>
      </div>

      <ol className="flex flex-col">
        {list.map((step, i) => (
          <li key={step.title} className="relative flex gap-3 pb-4 last:pb-0">
            {i < list.length - 1 ? (
              <span
                aria-hidden
                className={cn("absolute top-5 left-[9px] h-[calc(100%-16px)] w-0.5", step.state === "done" ? "bg-signal-good" : "bg-border")}
              />
            ) : null}
            <span aria-hidden className={cn("relative z-10 mt-0.5 size-5 shrink-0 rounded-full border-2", DOT[step.state])} />
            <div className="flex min-w-0 flex-col">
              <span className={cn("font-semibold text-body", TITLE[step.state])}>
                {step.title}
                <span className="sr-only"> - {step.state === "done" ? "done" : step.state === "current" ? "in progress" : "not started"}</span>
              </span>
              <span className="font-mono text-caption text-secondary-text">{step.sub}</span>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-2">
        {canMoney && needsDeposit ? (
          <Button size="desktop" block onClick={() => setDialog("deposit")}>
            Mark deposit confirmed
          </Button>
        ) : null}
        {canMoney && needsBalance ? (
          <Button size="desktop" block onClick={() => setDialog("balance")}>
            Record balance payment
          </Button>
        ) : null}
        <Link href={`/ops/fulfillment/purchase-orders/${po.id}/document`} className={buttonVariants({ intent: "ghost", size: "desktop", block: true })}>
          Download PO PDF
        </Link>
      </div>

      {dialog ? (
        <ConfirmDepositDialog open onClose={() => setDialog(null)} po={po} kind={dialog} canAdvance={canAdvance} />
      ) : null}
    </aside>
  );
}
