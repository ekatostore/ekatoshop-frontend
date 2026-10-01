import "server-only";

import { rawServerJson } from "@/lib/api/raw-server";
import { serverApi, unwrap } from "@/lib/api/server";
import type { Paginated } from "@/features/shop/types";

import { listStaffUsers } from "./staff";
import type { AuditActor, AuditLog, AuditQuery, CampaignFunnel, ChannelConfig, ExportJob, OperationsSummary, Role, Settings, SettingGroupSchema } from "./types";

export async function getSettingsSchema(): Promise<SettingGroupSchema[]> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/platform/settings/schema/"))) as SettingGroupSchema[];
}

export async function getSettings(): Promise<Settings> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/platform/settings/"))) as Settings;
}

export async function listRoles(): Promise<Role[]> {
  const api = await serverApi("staff");
  const page = (await unwrap(api.GET("/api/v1/auth/staff/roles/", { params: { query: { page: 1 } } }))) as Paginated<Role>;
  return page.results;
}

export async function listChannels(): Promise<ChannelConfig[]> {
  const api = await serverApi("staff");
  const page = (await unwrap(api.GET("/api/v1/notifications/channel-configs/", { params: { query: { page: 1 } } }))) as Paginated<ChannelConfig>;
  return page.results;
}

export async function listAudit(query: { page?: number; search?: string } = {}): Promise<Paginated<AuditLog>> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/platform/audit/", { params: { query } }))) as Paginated<AuditLog>;
}

export type AuditPageResult =
  | { ok: true; data: Paginated<AuditLog> }
  | { ok: false; status: number | null };

/**
 * The audit log screen's read. Goes through the raw helper because
 * `actor=system` (gap A4) isn't a UUID and the typed client would refuse it;
 * returns a result instead of throwing so an unsupported filter shows a
 * callout rather than the error page.
 */
export async function listAuditPage(query: AuditQuery): Promise<AuditPageResult> {
  try {
    const data = await rawServerJson<Paginated<AuditLog>>("staff", "/api/v1/platform/audit/", {
      query: { page: query.page, search: query.search, actor: query.actor, action: query.action, target_type: query.target_type },
    });
    return { ok: true, data };
  } catch (error) {
    const status = error instanceof Error ? Number.parseInt(error.message, 10) : Number.NaN;
    return { ok: false, status: Number.isFinite(status) ? status : null };
  }
}

/** Actor filter options: staff who can have acted (invites excluded), A–Z. */
export async function listAuditActors(): Promise<AuditActor[]> {
  const users = (await listStaffUsers()) ?? [];
  return users
    .filter((u) => u.status !== "invited")
    .map((u) => ({ id: u.id, name: u.full_name || u.email }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function listExportJobs(): Promise<ExportJob[]> {
  const api = await serverApi("staff");
  const page = (await unwrap(api.GET("/api/v1/platform/export-jobs/", { params: { query: { page: 1 } } }))) as Paginated<ExportJob>;
  return page.results;
}

export async function getCampaignFunnel(): Promise<CampaignFunnel> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/platform/analytics/campaigns/"))) as CampaignFunnel;
}

export async function getOperations(): Promise<OperationsSummary> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/platform/analytics/operations/"))) as OperationsSummary;
}
