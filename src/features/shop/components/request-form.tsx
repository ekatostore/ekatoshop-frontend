"use client";

import { Camera, Check, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition, type FormEvent } from "react";

import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";

import { uploadFailureReason, uploadToCloudinary } from "@/features/uploads/cloudinary";

import { createProductRequest, signRequestPhoto, similarCampaigns } from "../actions";
import { currentBand, ghs, nationalPhone, percent, dayMonth } from "../campaign-math";
import type { ProductRequestRow } from "../server";
import type { ShopCampaign } from "../types";
import { requestStatus } from "../request-status";
import { ProductImage } from "./campaign-ui";

/* Sans for words (product, link); the price and quantity add font-mono. */
const input =
  "h-12 w-full rounded-btn border border-border bg-surface px-3.5 text-input-mobile text-ink outline-none transition-[border-color,box-shadow] placeholder:text-muted hover:border-muted focus:border-accent focus:ring-2 focus:ring-accent/25 lg:text-body";
const label = "font-semibold text-caption text-secondary-text";

/**
 * Request a product (design A) → Request received (design B), one component
 * so the confirmation is instant. A photo goes straight from the phone to
 * Cloudinary with a signature from `shop/uploads/sign/`.
 */
const MAX_PHOTO = 5 * 1024 * 1024;
export function RequestForm({
  initialProduct = "",
  phone,
}: {
  initialProduct?: string;
  phone: string | null;
}) {
  const [product, setProduct] = useState(initialProduct);
  const [link, setLink] = useState("");
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("1");
  const [photo, setPhoto] = useState<{ url: string; preview: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) return setError("Choose a photo (JPG, PNG or WebP).");
    if (file.size > MAX_PHOTO) return setError("That photo is over 5 MB - try a smaller one.");
    setUploading(true);
    try {
      const signed = await signRequestPhoto();
      if (!signed.ok) return setError(signed.error.detail);
      const url = await uploadToCloudinary(file, signed.data);
      setPhoto({ url, preview: URL.createObjectURL(file) });
    } catch (e) {
      setError(
        `The photo didn’t upload. ${uploadFailureReason(e)} You can also paste a link instead.`,
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ row: ProductRequestRow; similar: ShopCampaign[] } | null>(
    null,
  );
  const [pending, start] = useTransition();
  const productRef = useRef<HTMLInputElement>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (product.trim().length < 3) {
      setError("Tell us what product you want.");
      productRef.current?.focus();
      return;
    }
    const willing = price.replace(/[^\d.]/g, "");
    start(async () => {
      const [res, similar] = await Promise.all([
        createProductRequest({
          product_text: product,
          link,
          photo_url: photo?.url,
          willing_price: willing || undefined,
          quantity: Math.max(1, Number.parseInt(qty, 10) || 1),
        }),
        similarCampaigns(product).catch(() => []),
      ]);
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      setSent({ row: res.data, similar });
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  if (sent) {
    const r = sent.row;
    const status = requestStatus(r.status, Boolean(r.campaign));
    const others = typeof r.people_asking === "number" ? r.people_asking - 1 : null;
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-col items-center gap-2 py-4 text-center">
          <span className="eka-pop grid size-16 place-items-center rounded-full bg-callout-success text-signal-good">
            <Check className="size-8" strokeWidth={2.5} aria-hidden />
          </span>
          <h2 className="mt-2 text-heading font-bold text-ink">Request received</h2>
          <p className="text-body-lg text-secondary-text">
            {r.product_text}
            {r.willing_price ? ` · up to ${ghs(Number(r.willing_price)).replace("GHS ", "₵")}` : ""}
            .
            {others && others > 0 ? (
              <>
                <br />
                {others} other {others === 1 ? "person has" : "people have"} asked for this.
              </>
            ) : null}
          </p>
        </div>
        <dl className="eka-rise rounded-box bg-background-modal px-4 py-1">
          <div className="flex justify-between border-b border-border-hairline py-3">
            <dt className="text-body text-secondary-text">Requested</dt>
            <dd className="text-body font-semibold text-ink">{dayMonth(r.created_at, true)}</dd>
          </div>
          {typeof r.people_asking === "number" ? (
            <div className="flex justify-between border-b border-border-hairline py-3">
              <dt className="text-body text-secondary-text">People asking</dt>
              <dd className="text-body font-semibold text-signal-good">{r.people_asking}</dd>
            </div>
          ) : null}
          <div className="flex justify-between py-3">
            <dt className="text-body text-secondary-text">Status</dt>
            <dd className="text-body font-semibold text-callout-warn-fg">{status.label}</dd>
          </div>
        </dl>
        {sent.similar.length ? (
          <section
            className="eka-rise rounded-box bg-background-modal p-4"
            style={{ ["--i" as string]: 1 }}
          >
            <h2 className="mb-3 text-body-lg font-bold text-ink">While you wait</h2>
            <ul className="flex flex-col gap-3">
              {sent.similar.map((c) => (
                <li key={c.id}>
                  <Link href={`/campaigns/${c.id}`} className="flex items-center gap-3">
                    <span className="size-12 shrink-0 overflow-hidden rounded-box">
                      <ProductImage campaign={c} caption={false} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-body font-semibold text-ink">
                        {c.product_title || c.title}
                      </span>
                      <span className="block font-mono text-caption text-secondary-text">
                        {ghs(currentBand(c)?.price ?? 0).replace("GHS ", "₵")} · {percent(c)}% to
                        target
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <Link
          href={`/search?q=${encodeURIComponent(r.product_text)}`}
          className="mt-2 inline-flex h-12 items-center justify-center rounded-btn bg-primary text-body-lg font-bold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none"
        >
          Browse similar group buys
        </Link>
        <Link
          href="/requests"
          className="inline-flex h-12 items-center justify-center rounded-btn border border-border bg-surface text-body-lg font-bold text-ink transition-colors hover:bg-background-modal focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none"
        >
          See my requests
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <p className="text-body text-secondary-text lg:hidden">
        Tell us what you want and we’ll look for a supplier. When enough people ask for the same
        thing, we open a group buy.
      </p>

      <fieldset className="flex flex-col gap-3.5">
        <legend className="mb-3 text-body-lg font-semibold text-ink">What do you want?</legend>
        <label className="flex flex-col gap-1.5">
          <span className={label}>Product</span>
          <input
            ref={productRef}
            className={input}
            value={product}
            onChange={(e) => setProduct(e.target.value)}
            placeholder={'Samsung 43" smart TV'}
            maxLength={200}
            autoFocus={!initialProduct}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={label}>
            Link <span className="font-normal text-muted">(optional)</span>
          </span>
          <input
            className={input}
            type="url"
            inputMode="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="jumia.com.gh/samsung-43…"
          />
        </label>
        <div className="flex items-center gap-3 rounded-box border border-dashed border-border p-3">
          {photo ? (
            <span className="eka-pop relative size-16 shrink-0 overflow-hidden rounded-box border border-border-card">
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
              <img
                src={photo.preview}
                alt="Your product photo"
                className="size-full object-cover"
              />
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => setPhoto(null)}
                className="absolute top-0.5 right-0.5 grid size-5 place-items-center rounded-full bg-nav/70 text-on-solid focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
              >
                <X className="size-3" aria-hidden />
              </button>
            </span>
          ) : (
            <span
              aria-hidden
              className="grid size-16 shrink-0 place-items-center rounded-box bg-background-modal text-muted"
            >
              <Camera className="size-6" />
            </span>
          )}
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-caption text-secondary-text">
              A photo helps us find the exact model. Optional.
            </span>
            <Button
              type="button"
              intent="outline"
              size="desktop"
              loading={uploading}
              onClick={() => fileRef.current?.click()}
              className="h-9 w-fit"
            >
              <Camera className="size-4" aria-hidden />
              {uploading ? "Uploading…" : photo ? "Change photo" : "Attach a photo"}
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => void pickPhoto(e.target.files?.[0])}
          />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3.5 border-t border-border-hairline pt-5">
        <legend className="sr-only">Your offer</legend>
        <p aria-hidden className="text-body-lg font-semibold text-ink">
          Your offer
        </p>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className={label}>How much would you pay?</span>
            <span className="relative">
              <span
                className="absolute inset-y-0 left-3.5 grid place-items-center font-mono text-muted"
                aria-hidden
              >
                ₵
              </span>
              <input
                className={cn(input, "pl-8 font-mono")}
                inputMode="numeric"
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/[^\d,]/g, ""))}
                placeholder="2,800"
              />
            </span>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={label}>How many?</span>
            <span className="relative">
              <input
                className={cn(input, "font-mono")}
                inputMode="numeric"
                value={qty}
                onChange={(e) => setQty(e.target.value.replace(/\D/g, "").slice(0, 3))}
              />
              <span
                className="absolute inset-y-0 right-3.5 grid place-items-center font-mono text-muted"
                aria-hidden
              >
                unit{qty === "1" ? "" : "s"}
              </span>
            </span>
          </label>
        </div>
      </fieldset>

      {phone ? (
        <p className="text-caption text-muted">
          We’ll message you on {nationalPhone(phone)} when a group buy for this opens.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-body text-danger">
          {error}
        </p>
      ) : null}
      <Button
        type="submit"
        size="mobile"
        block
        loading={pending}
        disabled={uploading}
        className="text-body-lg font-bold"
      >
        {pending ? "Sending…" : "Send request"}
      </Button>
    </form>
  );
}
