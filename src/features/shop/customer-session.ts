import "server-only";

import { cache } from "react";

import { isApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";
import { hasSession } from "@/lib/auth/session";

/**
 * Optional customer identity for the shop shell. Browsing is public, so this
 * returns null when there's no cookie or the session has lapsed - the header
 * shows "Sign in" rather than erroring.
 */
export interface CustomerMe {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  /** Confirmed by link (/verify-email). Unlocks email codes for sign-in and reset. */
  email_verified?: boolean;
  phone_verified: boolean;
  wallet_balance: string;
  referral_code: string;
  preferred_channel: string;
  language: string;
  /** Profile photo; null → initials. */
  avatar_url?: string | null;
}

/** Once per request: the layout and the page can both ask without a second API call. */
export const getCustomerMe = cache(loadCustomerMe);

async function loadCustomerMe(): Promise<CustomerMe | null> {
  if (!(await hasSession("customer"))) return null;
  try {
    const api = await serverApi("customer");
    return (await unwrap(api.GET("/api/v1/auth/customer/me/"))) as CustomerMe;
  } catch (error) {
    if (isApiError(error) && error.isSessionEnded) return null;
    throw error;
  }
}
