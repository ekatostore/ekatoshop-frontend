"use client";

import { CircleCheck, Copy, Download, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { cn } from "@/lib/cn";

import type { BroadcastCounts } from "../types";
import { broadcastLine } from "./launch-notifications";

/**
 * The two go-live modals from the designs, shared by the Create page and the
 * campaign detail page:
 *   PublishConfirmDialog - summary rows (incl. launch reach), optional
 *                          notification toggles, and the "tiers lock" warning
 *   CampaignLiveDialog   - success state with broadcast counts, the short
 *                          customer link and the flier download
 * Both sit on the native <dialog> (focus trap, Esc, top layer) with the
 * designs' tinted body and white header.
 */

function useNativeDialog(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);
  return ref;
}

function Shell({
  open,
  onClose,
  labelledBy,
  width,
  children,
}: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  width: string;
  children: ReactNode;
}) {
  const ref = useNativeDialog(open);
  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className={cn(
        "m-auto w-[calc(100%-1.5rem)] bg-transparent p-0 backdrop:bg-ink/45 backdrop:backdrop-blur-[1px]",
        "open:animate-in open:fade-in-0 open:zoom-in-[0.98] open:duration-150",
        width,
      )}
    >
      <div className="flex max-h-[88dvh] flex-col overflow-hidden rounded-card bg-background-modal shadow-modal">
        {children}
      </div>
    </dialog>
  );
}

export interface PublishSummary {
  moqTarget: number;
  /** Pre-formatted, e.g. "16 Sep 23:59". */
  closes: string;
  /** Pre-formatted, e.g. "4,600 / 4,250 / 3,950". */
  tiers: string;
  /** Optional extra row - e.g. max per buyer or landed cost. */
  extra?: { label: string; value: string };
  /** "9,652 · WhatsApp + push" from the launch-notification choice. */
  reach?: string;
}

export function PublishConfirmDialog({
  open,
  onClose,
  onConfirm,
  pending,
  summary,
  notifications,
  confirmDisabled = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  pending: boolean;
  summary: PublishSummary;
  /** Channel toggles, shown when the choice wasn't already made on the page. */
  notifications?: ReactNode;
  /** e.g. while launch reach is still loading. */
  confirmDisabled?: boolean;
}) {
  const rows = [
    { label: "MOQ target", value: `${summary.moqTarget} units` },
    { label: "Closes", value: summary.closes },
    { label: "Tiers", value: summary.tiers },
    ...(summary.extra ? [summary.extra] : []),
    ...(summary.reach ? [{ label: "Launch reach", value: summary.reach }] : []),
  ];
  return (
    <Shell open={open} onClose={pending ? () => undefined : onClose} labelledBy="publish-title" width="max-w-[420px]">
      <div className="bg-surface px-4 pt-3.5 pb-3">
        <h2 id="publish-title" className="font-bold text-title-lg text-ink">
          Publish this campaign?
        </h2>
        <p className="mt-0.5 text-caption text-secondary-text">
          It goes live immediately and starts accepting paid commitments.
        </p>
      </div>
      <dl className="border-y border-border bg-surface">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-4 border-b border-border-hairline px-4 py-2.5 last:border-0">
            <dt className="text-caption text-secondary-text">{row.label}</dt>
            <dd className="font-mono text-caption font-medium text-ink tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
      {notifications ? (
        <div className="border-b border-border bg-surface px-4 pt-3 pb-1">
          <p className="font-semibold text-caption text-ink">Launch notifications</p>
          {notifications}
        </div>
      ) : null}
      <div className="bg-surface px-4 py-3">
        <p className="flex items-start gap-2 rounded-input border border-callout-warn-border bg-callout-warn px-2.5 py-2 text-caption text-callout-warn-fg">
          <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          Tiers and MOQ can&apos;t be edited once a buyer has paid. The deadline can still be extended.
        </p>
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-border bg-background-mobile px-4 py-3 sm:flex-row sm:justify-end">
        <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
          Back to editing
        </Button>
        <Button intent="success" size="desktop" onClick={onConfirm} loading={pending} disabled={confirmDisabled}>
          Publish campaign
        </Button>
      </div>
    </Shell>
  );
}

export function CampaignLiveDialog({
  open,
  onClose,
  campaignId,
  code,
  title,
  shareUrl,
  broadcast,
}: {
  open: boolean;
  onClose: () => void;
  campaignId: string;
  code: string;
  title: string;
  /** CampaignAdmin.share_url, e.g. https://ekatostore.com/c/2044-hp-250-g9. */
  shareUrl?: string;
  /** Counts from the publish response; null/absent = no broadcast was sent. */
  broadcast?: BroadcastCounts | null;
}) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  // The long route still works if the backend hasn't set PUBLIC_SHOP_URL yet.
  const url = shareUrl || `${origin}/campaigns/${campaignId}`;
  const display = url.replace(/^https?:\/\//, "");
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${title} - join the group buy: ${url}`)}`;
  const flier = `/api/v1/campaigns/campaigns/${campaignId}/flier/`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy. Select the link and copy it manually.");
    }
  }

  return (
    <Shell open={open} onClose={onClose} labelledBy="live-title" width="max-w-[556px]">
      <div className="border-b border-border bg-surface px-5 py-3.5">
        <h2 id="live-title" className="font-bold text-title-lg text-ink">
          Campaign #{code} is live
        </h2>
      </div>
      <div className="flex flex-col gap-3 overflow-y-auto px-5 py-5">
        <div className="flex items-center gap-3 rounded-card border border-callout-success-border bg-callout-success px-4 py-3">
          <CircleCheck className="size-7 shrink-0 fill-signal-good text-callout-success" aria-hidden />
          <div className="min-w-0">
            <p className="font-semibold text-body text-callout-success-fg">
              {broadcast ? "Published and broadcast sent" : "Published"}
            </p>
            <p className="text-caption text-secondary-text">
              {broadcast ? broadcastLine(broadcast) : "It's on the shop now and accepting paid commitments."}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 rounded-card border border-border-card bg-surface p-4">
          <p className="font-semibold text-body text-ink">Customer link</p>
          <div className="flex h-10 items-center gap-2 rounded-input border border-border px-3">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              title="Open customer page"
              className="min-w-0 flex-1 truncate font-mono text-caption text-accent hover:underline"
            >
              {display}
            </a>
            <button type="button" onClick={copy} className="inline-flex items-center gap-1 font-semibold text-caption text-ink hover:text-accent">
              <Copy className="size-3.5 sm:hidden" aria-hidden />
              <span className="max-sm:sr-only">Copy</span>
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={buttonVariants({ intent: "ghost", size: "desktop", className: "h-10" })}>
              Share to WhatsApp groups
            </a>
            <a href={flier} download={`campaign-${code}-flier.png`} className={buttonVariants({ intent: "ghost", size: "desktop", className: "h-10" })}>
              <Download className="size-3.5" aria-hidden /> Download flier image
            </a>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <Link
            href={`/ops/campaigns/${campaignId}`}
            onClick={onClose}
            autoFocus
            className={buttonVariants({ size: "desktop", className: "h-10" })}
          >
            Open campaign dashboard
          </Link>
          <Link
            href="/ops/campaigns/new"
            onClick={onClose}
            className={buttonVariants({ intent: "ghost", size: "desktop", className: "h-10 bg-background-mobile" })}
          >
            Create another
          </Link>
        </div>
      </div>
    </Shell>
  );
}
