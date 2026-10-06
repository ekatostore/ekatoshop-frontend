"use client";

import { Camera, X } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Textarea } from "@/components/ui";
import { fileType, useAttachments } from "@/features/support/attachments";

import { saveReview, signReviewUpload } from "./actions";
import { Stars, StarInput } from "./stars";
import type { OwnReview } from "./types";

const MAX_PHOTOS = 4;

/**
 * "Rate your item" on a delivered order: stars, a few words, up to 4 photos
 * (unboxing shots help the next buyers most). One review per order; editable.
 */
export function ReviewCard({ orderId, productTitle, initial }: { orderId: string; productTitle: string; initial: OwnReview | null }) {
  const [saved, setSaved] = useState<OwnReview | null>(initial);
  const [editing, setEditing] = useState(initial === null);
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [body, setBody] = useState(initial?.body ?? "");
  const [kept, setKept] = useState<string[]>(initial?.photos ?? []);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const attach = useAttachments(signReviewUpload);
  const fileInput = useRef<HTMLInputElement>(null);
  const total = kept.length + attach.files.length;

  function addPhotos(list: FileList | null) {
    if (!list) return;
    const images = Array.from(list).filter((f) => fileType(f).startsWith("image/"));
    attach.add(images.slice(0, Math.max(0, MAX_PHOTOS - total)));
  }

  function submit() {
    if (rating < 1) return setError("Choose a star rating first.");
    if (attach.uploading) return setError("Wait for your photos to finish uploading.");
    setError(null);
    start(async () => {
      const res = await saveReview(orderId, { rating, body: body.trim(), photos: [...kept, ...attach.ready.map((f) => f.url)] });
      if (!res.ok) {
        setError(res.error.fieldErrors ? Object.values(res.error.fieldErrors).flat()[0] ?? res.error.detail : res.error.detail);
        return;
      }
      setSaved(res.data);
      setKept(res.data.photos);
      attach.clear();
      setEditing(false);
      toast.success("Thanks - your review helps the next buyers.");
    });
  }

  if (saved && !editing) {
    return (
      <section aria-labelledby="your-review" className="rounded-card border border-border-card bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="your-review" className="font-bold text-body-lg text-ink">Your review</h2>
          <button type="button" onClick={() => setEditing(true)} className="font-semibold text-accent text-body hover:underline">Edit</button>
        </div>
        <Stars rating={saved.rating} className="mt-2 text-[18px]" />
        {saved.body ? <p className="mt-2 whitespace-pre-line text-body text-ink">{saved.body}</p> : null}
        {saved.photos.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {saved.photos.map((u) => (
              // eslint-disable-next-line @next/next/no-img-element -- buyer photo on Cloudinary (already optimised)
              <img key={u} src={u} alt="" className="size-16 rounded-box border border-border-card object-cover" />
            ))}
          </div>
        ) : null}
        {saved.status === "hidden" ? <Callout tone="info" className="mt-3">Hidden by our team, so other buyers don’t see it.</Callout> : null}
      </section>
    );
  }

  return (
    <section aria-labelledby="rate-item" className="flex flex-col gap-4 rounded-card border border-border-card bg-surface p-5">
      <div>
        <h2 id="rate-item" className="font-bold text-body-lg text-ink">Rate your {productTitle}</h2>
        <p className="mt-1 text-body text-secondary-text">Shown on this product for the next buyers, with your first name and initial.</p>
      </div>
      <StarInput value={rating} onChange={setRating} />
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold text-body text-ink">Your review <span className="font-normal text-muted">(optional)</span></span>
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={4} placeholder="How is it? Did it match the description?" />
        <span className="self-end font-mono text-caption text-muted tabular-nums">{body.length}/1000</span>
      </label>

      <div className="flex flex-col gap-2">
        <span className="font-semibold text-body text-ink">Photos <span className="font-normal text-muted">(up to {MAX_PHOTOS} - unboxing shots help most)</span></span>
        <div className="flex flex-wrap gap-2">
          {kept.map((u) => (
            <span key={u} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- buyer photo on Cloudinary */}
              <img src={u} alt="" className="size-16 rounded-box border border-border-card object-cover" />
              <button type="button" aria-label="Remove photo" onClick={() => setKept((k) => k.filter((x) => x !== u))} className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-ink text-surface">
                <X className="size-3" aria-hidden />
              </button>
            </span>
          ))}
          {attach.files.map((f) => (
            <span key={f.key} className="relative">
              {f.preview ? (
                // eslint-disable-next-line @next/next/no-img-element -- local preview
                <img src={f.preview} alt="" className={`size-16 rounded-box border border-border-card object-cover ${f.state === "uploading" ? "opacity-50" : ""}`} />
              ) : (
                <span className="grid size-16 place-items-center rounded-box border border-border-card text-caption text-muted">{f.state === "failed" ? "Failed" : "…"}</span>
              )}
              <button type="button" aria-label="Remove photo" onClick={() => attach.remove(f.key)} className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-ink text-surface">
                <X className="size-3" aria-hidden />
              </button>
            </span>
          ))}
          {total < MAX_PHOTOS ? (
            <button type="button" onClick={() => fileInput.current?.click()} className="grid size-16 place-items-center rounded-box border border-border-card border-dashed text-secondary-text hover:bg-background-modal" aria-label="Add photos">
              <Camera className="size-5" aria-hidden />
            </button>
          ) : null}
          <input ref={fileInput} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
        </div>
        {attach.notice ? <p className="text-caption text-signal-warn">{attach.notice}</p> : null}
      </div>

      {error ? <Callout tone="error">{error}</Callout> : null}
      <div className="flex gap-2">
        <Button intent="primary" data-needs-network onClick={submit} loading={pending}>{saved ? "Save changes" : "Post review"}</Button>
        {saved ? <Button intent="ghost" onClick={() => setEditing(false)} disabled={pending}>Cancel</Button> : null}
      </div>
    </section>
  );
}
