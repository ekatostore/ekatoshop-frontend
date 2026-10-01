import "server-only";

import { isApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";

import type { Wallet } from "./types";

/** Customer wallet balance for the "use my wallet" toggle. Null on a dead
 *  session so the checkout page can still render (the guard handles redirect). */
export async function fetchWallet(): Promise<Wallet | null> {
  try {
    const api = await serverApi("customer");
    return (await unwrap(api.GET("/api/v1/shop/wallet/"))) as Wallet;
  } catch (error) {
    if (isApiError(error) && error.isSessionEnded) return null;
    throw error;
  }
}
