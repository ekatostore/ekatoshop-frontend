"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { cldUrl } from "@/features/uploads/cloudinary";
import { ImageUploader } from "@/features/uploads/image-uploader";

import { createImage, deleteImage } from "../actions";
import type { AdminImage } from "../types";

/**
 * Campaign images. Uploads go straight to Cloudinary (signed), and we store the
 * returned secure_url; thumbnails are served through Cloudinary transforms
 * (f_auto,q_auto + resize) so we never keep multiple sizes.
 */
export function ImageEditor({
  campaignId,
  images,
  canEdit,
}: {
  campaignId: string;
  images: AdminImage[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function add(url: string) {
    return new Promise<void>((resolve) => {
      startTransition(async () => {
        const res = await createImage(campaignId, url, images.length);
        if (!res.ok) toast.error(res.error.detail);
        else router.refresh();
        resolve();
      });
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      const res = await deleteImage(id);
      if (!res.ok) {
        toast.error(res.error.detail);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {images.length > 0 ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((image) => (
            <div key={image.id} className="group relative aspect-square overflow-hidden rounded-box bg-hatch">
              {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary CDN URL */}
              <img
                src={cldUrl(image.url, { w: 240, h: 240, fill: true })}
                alt=""
                loading="lazy"
                className="size-full object-cover"
              />
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => remove(image.id)}
                  disabled={pending}
                  aria-label="Remove image"
                  className="absolute top-1 right-1 grid size-7 place-items-center rounded-full bg-nav/70 text-surface opacity-0 transition-opacity group-hover:opacity-100"
                >
                  <Trash2 className="size-3.5" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-body text-secondary-text">No images yet.</p>
      )}

      {canEdit ? <ImageUploader folder="campaigns" onUploaded={add} disabled={pending} label="Upload campaign image" /> : null}
    </div>
  );
}
