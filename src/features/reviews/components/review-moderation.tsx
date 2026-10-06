"use client";

import { EyeOff, Eye } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Dialog, Textarea } from "@/components/ui";

import { setReviewVisibility } from "../actions";
import { Stars } from "../stars";
import type { StaffReview } from "../types";

/** Ops: read reviews; hide abusive ones (reason goes to the audit log) or publish them again. */
export function ReviewModeration({ reviews, canEdit }: { reviews: StaffReview[]; canEdit: boolean }) {
  const [hiding, setHiding] = useState<StaffReview | null>(null);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();

  function act(r: StaffReview, publish: boolean, why = "") {
    start(async () => {
      const res = await setReviewVisibility(r.id, publish, why);
      if (!res.ok) return void toast.error(res.error.detail);
      toast.success(publish ? "Review published" : "Review hidden");
      setHiding(null);
      setReason("");
    });
  }

  if (!reviews.length) return <p className="py-10 text-center text-body text-secondary-text">No reviews here yet.</p>;

  return (
    <>
      <ul className="flex flex-col gap-3">
        {reviews.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 rounded-card border border-border-card bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Stars rating={r.rating} className="text-[15px]" />
                <span className="font-semibold text-body text-ink">{r.author}</span>
                <span className="text-caption text-muted">on {r.product.title}</span>
                {r.status === "hidden" ? <span className="rounded-full bg-background-modal px-2 py-0.5 font-semibold text-caption text-secondary-text">Hidden</span> : null}
              </div>
              {canEdit ? (
                r.status === "published" ? (
                  <Button intent="ghost" size="desktop" onClick={() => setHiding(r)} disabled={pending}>
                    <EyeOff className="size-4" aria-hidden /> Hide
                  </Button>
                ) : (
                  <Button intent="secondary" size="desktop" onClick={() => act(r, true)} loading={pending}>
                    <Eye className="size-4" aria-hidden /> Publish
                  </Button>
                )
              ) : null}
            </div>
            {r.body ? <p className="whitespace-pre-line text-body text-ink">{r.body}</p> : <p className="text-body text-muted">No text, rating only.</p>}
            {r.photos.length ? (
              <div className="flex flex-wrap gap-2">
                {r.photos.map((u) => (
                  <a key={u} href={u} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element -- buyer photo on Cloudinary */}
                    <img src={u} alt="" className="size-16 rounded-box border border-border-card object-cover" />
                  </a>
                ))}
              </div>
            ) : null}
            <p className="text-caption text-muted">
              {new Date(r.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
              {r.campaign_code ? ` · group buy #${r.campaign_code}` : ""} ·{" "}
              <Link href={`/ops/orders/${r.order_id}`} className="text-accent hover:underline">order</Link>
              {r.status === "hidden" && r.hidden_reason ? ` · hidden: ${r.hidden_reason}` : ""}
            </p>
          </li>
        ))}
      </ul>

      <Dialog
        open={hiding !== null}
        onClose={() => { if (!pending) setHiding(null); }}
        title="Hide this review?"
        footer={
          <>
            <Button intent="ghost" onClick={() => setHiding(null)} disabled={pending}>Cancel</Button>
            <Button intent="danger" onClick={() => hiding && act(hiding, false, reason)} loading={pending}>Hide review</Button>
          </>
        }
      >
        <div className="flex flex-col gap-2 text-body text-secondary-text">
          <p>Buyers won’t see it any more; the buyer keeps it on their order. You can publish it again later.</p>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-ink">Reason (for the audit log)</span>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} rows={2} placeholder="e.g. abusive language, phone number in the text" />
          </label>
        </div>
      </Dialog>
    </>
  );
}
