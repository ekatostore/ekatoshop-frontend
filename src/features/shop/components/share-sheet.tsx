"use client";

import { Check, FileText, Link2, Share2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/cn";

import { Sheet } from "./sheet";

/**
 * Share this group buy (design: share sheet). Leads with what the group still
 * needs and says plainly that sharing doesn't change the sharer's own price.
 * Every link carries the sharer's referral code (`?ref=`), which is how
 * "4 people joined through your links" is counted (A15).
 */

function withRef(url: string, code?: string | null): string {
  if (!code) return url;
  try {
    const u = new URL(url);
    u.searchParams.set("ref", code);
    return u.toString();
  } catch {
    return `${url}${url.includes("?") ? "&" : "?"}ref=${encodeURIComponent(code)}`;
  }
}

/** "ekatostore.com/c/2041" - readable in the message; the real link keeps the scheme. */
const display = (url: string) => url.replace(/^https?:\/\//, "").replace(/\?.*$/, "");

export function ShareSheet({
  title,
  shareUrl,
  unitsToGo,
  priceLabel,
  wasPriceLabel,
  closesLabel,
  referral,
  refCode,
  campaignId,
  trigger = "button",
  className,
}: {
  title: string;
  shareUrl: string;
  unitsToGo?: number;
  priceLabel?: string;
  wasPriceLabel?: string;
  closesLabel?: string;
  referral?: { joined: number; credit: string; perReferral?: string };
  /** The sharer's referral code, added to every shared link. */
  refCode?: string | null;
  /** For the flier (a PNG whose QR code carries the sharer's referral link). No id, no flier tile. */
  campaignId?: string;
  /** `icon` for a round icon button beside Save, `button` for a full-width action. */
  trigger?: "icon" | "button";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"message" | "link" | null>(null);
  const [flierBusy, setFlierBusy] = useState(false);
  const flierUrl = campaignId
    ? `/api/v1/shop/campaigns/${encodeURIComponent(campaignId)}/flier/${refCode ? `?ref=${encodeURIComponent(refCode)}` : ""}`
    : null;

  /** Phones: the system share sheet with the image attached (WhatsApp, status…). Elsewhere: open it to save or print. */
  async function shareFlier() {
    if (!flierUrl || flierBusy) return;
    setFlierBusy(true);
    trackEvent("Share", { method: "flier" });
    try {
      const res = await fetch(flierUrl);
      if (res.ok) {
        const file = new File([await res.blob()], "ekatostore-group-buy.png", { type: "image/png" });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], text: link });
          return;
        }
      }
      window.open(flierUrl, "_blank", "noopener");
    } catch (error) {
      if ((error as Error).name !== "AbortError") window.open(flierUrl, "_blank", "noopener");
    } finally {
      setFlierBusy(false);
    }
  }
  const link = withRef(shareUrl, refCode);
  const message = [
    `I'm in a group buy for the ${title}`,
    priceLabel ? ` at ${priceLabel}` : "",
    wasPriceLabel ? ` instead of ${wasPriceLabel}` : "",
    ".",
    unitsToGo ? ` ${unitsToGo} unit${unitsToGo === 1 ? "" : "s"} left` : "",
    closesLabel ? `, ${closesLabel}` : "",
    `: ${display(link)}`,
  ].join("");
  const full = message.replace(display(link), link);

  async function copy(text: string, what: "message" | "link") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      trackEvent("Share", { method: what === "message" ? "copy-message" : "copy-link" });
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      /* clipboard blocked - the text is on screen to select */
    }
  }

  async function openShare() {
    // Phones: the native share sheet first; the in-app sheet if it's unavailable or dismissed.
    if (trigger === "icon" && typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text: message, url: link });
        trackEvent("Share", { method: "native" });
        return;
      } catch {
        /* cancelled */
      }
    }
    setOpen(true);
  }

  const tile = "flex flex-col items-center gap-2";
  const box = "grid h-14 w-full place-items-center rounded-card font-bold text-body transition-transform active:scale-95";

  return (
    <>
      {trigger === "icon" ? (
        <button type="button" onClick={openShare} aria-label="Share this group buy" className={cn("grid size-10 place-items-center rounded-btn bg-surface/95 text-ink shadow-sm backdrop-blur transition-colors hover:bg-surface", className)}>
          <Share2 className="size-[18px]" aria-hidden />
        </button>
      ) : (
        <Button intent="ghost" block onClick={openShare} className={className}>
          <Share2 className="size-4" aria-hidden /> Share this group buy
        </Button>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Share this group buy"
        subtitle={`${unitsToGo ? `${unitsToGo} unit${unitsToGo === 1 ? "" : "s"} to go. ` : ""}Every person who joins locks their own price - sharing doesn’t change yours.`}
      >
        <div className="flex flex-col gap-4 pb-6">
          <div className="rounded-card border border-border-card bg-background-modal px-4 py-3.5">
            <p className="text-body text-ink">“{message}”</p>
            <button type="button" onClick={() => copy(full, "message")} className="mt-2 inline-flex items-center gap-1.5 font-semibold text-accent text-body">
              {copied === "message" ? <Check className="eka-pop size-4" aria-hidden /> : null}
              {copied === "message" ? "Copied" : "Copy message"}
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            <a href={`https://wa.me/?text=${encodeURIComponent(full)}`} target="_blank" rel="noreferrer" className={tile} onClick={() => trackEvent("Share", { method: "whatsapp" })}>
              <span className={cn(box, "bg-callout-success text-signal-good")}>WA</span>
              <span className="text-caption text-secondary-text">WhatsApp</span>
            </a>
            <a href={`sms:?&body=${encodeURIComponent(full)}`} className={tile}>
              <span className={cn(box, "bg-background-modal text-ink")}>SMS</span>
              <span className="text-caption text-secondary-text">Message</span>
            </a>
            <button type="button" onClick={() => copy(link, "link")} className={tile}>
              <span className={cn(box, "bg-background-modal text-ink")}>{copied === "link" ? <Check className="eka-pop size-5 text-signal-good" aria-hidden /> : <Link2 className="size-5" aria-hidden />}</span>
              <span className="text-caption text-secondary-text">{copied === "link" ? "Copied" : "Copy link"}</span>
            </button>
            {flierUrl ? (
              <button type="button" onClick={shareFlier} disabled={flierBusy} aria-busy={flierBusy} className={tile}>
                <span className={cn(box, "bg-background-modal text-ink")}><FileText className="size-5" aria-hidden /></span>
                <span className="text-caption text-secondary-text">{flierBusy ? "Preparing…" : "Flier"}</span>
              </button>
            ) : null}
          </div>

          {referral ? (
            <div className="rounded-card border border-border-card px-4 py-3.5">
              <p className="font-bold text-body text-ink">Your referrals</p>
              <div className="mt-1 flex items-baseline justify-between gap-3">
                <span className="text-body text-secondary-text">{referral.joined} {referral.joined === 1 ? "person" : "people"} joined through your links</span>
                <span className="font-bold font-mono text-heading text-signal-good">{referral.credit}</span>
              </div>
              {referral.perReferral ? <p className="mt-1 text-caption text-muted">{referral.perReferral} credit per successful referral, applied to your next group buy.</p> : null}
            </div>
          ) : null}
        </div>
      </Sheet>
    </>
  );
}
