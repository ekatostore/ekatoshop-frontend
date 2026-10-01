import "server-only";

import { isApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";
import type { Paginated } from "@/features/shop/types";

import type { CustomerNotification, ReferralOverview, SupportThread, Wallet } from "./types";

export async function fetchWallet(): Promise<Wallet> {
  const api = await serverApi("customer");
  return (await unwrap(api.GET("/api/v1/shop/wallet/"))) as Wallet;
}

export async function fetchReferrals(): Promise<ReferralOverview> {
  const api = await serverApi("customer");
  return (await unwrap(api.GET("/api/v1/shop/referrals/"))) as ReferralOverview;
}

export async function fetchNotifications(): Promise<CustomerNotification[]> {
  const api = await serverApi("customer");
  return (await unwrap(api.GET("/api/v1/shop/notifications/"))) as CustomerNotification[];
}

export async function fetchSupportThreads(page = 1): Promise<Paginated<SupportThread>> {
  const api = await serverApi("customer");
  return (await unwrap(
    api.GET("/api/v1/shop/support/", { params: { query: { page } } }),
  )) as Paginated<SupportThread>;
}

export async function fetchSupportThread(id: string): Promise<SupportThread | null> {
  try {
    const api = await serverApi("customer");
    return (await unwrap(
      api.GET("/api/v1/shop/support/{id}/", { params: { path: { id } } }),
    )) as SupportThread;
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}
