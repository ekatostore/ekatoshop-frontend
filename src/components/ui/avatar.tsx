"use client";

import { useState } from "react";

import { cldUrl } from "@/features/uploads/cloudinary";
import { cn } from "@/lib/cn";

const SIZES = {
  sm: "size-7 text-caption",
  md: "size-9 text-label",
  lg: "size-11 text-body",
  xl: "size-20 text-heading",
};
/** Pixel size requested from Cloudinary: 2× the displayed size, for sharp screens. */
const PX = { sm: 56, md: 72, lg: 88, xl: 160 };

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

/**
 * The person's photo when they've added one, otherwise their initials. A photo
 * that fails to load falls back to initials too.
 */
export function Avatar({
  name,
  src,
  size = "md",
  className,
}: {
  name: string;
  src?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  const photo = src && broken !== src ? cldUrl(src, { w: PX[size], h: PX[size], fill: true }) : null;
  return (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-accent/10 font-semibold text-accent",
        SIZES[size],
        className,
      )}
      aria-hidden
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- Cloudinary already resizes; next/image would double-process
        <img src={photo} alt="" className="size-full object-cover" onError={() => setBroken(src ?? null)} />
      ) : (
        initials(name)
      )}
    </span>
  );
}
