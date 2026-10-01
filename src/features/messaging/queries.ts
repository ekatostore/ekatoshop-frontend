import "server-only";

import { serverApi, unwrap } from "@/lib/api/server";
import type { Paginated } from "@/features/shop/types";

import type { LogQuery, MessageTemplate, NotificationLog } from "./types";

export async function listTemplates(): Promise<MessageTemplate[]> {
  const api = await serverApi("staff");
  const page = (await unwrap(
    api.GET("/api/v1/notifications/templates/", { params: { query: { page: 1 } } }),
  )) as Paginated<MessageTemplate>;
  return page.results;
}

export async function listLog(query: LogQuery = {}): Promise<Paginated<NotificationLog>> {
  const api = await serverApi("staff");
  return (await unwrap(
    api.GET("/api/v1/notifications/log/", { params: { query } }),
  )) as Paginated<NotificationLog>;
}
