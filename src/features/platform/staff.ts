import "server-only";

import { rawServerJson } from "@/lib/api/raw-server";

import type { Paginated } from "./types";

/** A console user (proposed GET auth/staff/users/). */
export interface StaffUser {
  id: string;
  full_name: string;
  email: string;
  role_id: string | null;
  role_name: string | null;
  status: "active" | "invited" | "suspended";
  last_active_at?: string | null;
}

/** Staff list, or null while the endpoint isn't live. */
export async function listStaffUsers(): Promise<StaffUser[] | null> {
  try {
    const data = await rawServerJson<Paginated<StaffUser> | StaffUser[]>("staff", "/api/v1/auth/staff/users/");
    return Array.isArray(data) ? data : data.results;
  } catch {
    return null;
  }
}
