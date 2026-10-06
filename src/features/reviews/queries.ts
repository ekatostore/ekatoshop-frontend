import "server-only";

import type { Paginated } from "@/features/shop/types";
import { rawServerJson } from "@/lib/api/raw-server";

import type { StaffReview } from "./types";

/** Ops: product reviews, newest first. */
export async function listStaffReviews(q: { status?: string; page?: number } = {}): Promise<Paginated<StaffReview>> {
  const u = new URLSearchParams();
  if (q.status === "published" || q.status === "hidden") u.set("status", q.status);
  if (q.page && q.page > 1) u.set("page", String(q.page));
  const s = u.toString();
  return rawServerJson<Paginated<StaffReview>>("staff", `/api/v1/engagement/reviews/${s ? `?${s}` : ""}`);
}
