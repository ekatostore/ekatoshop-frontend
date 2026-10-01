import "server-only";

import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";

import { env } from "@/env";

import { forwardedClientHeaders } from "./client-ip";

/**
 * Forwarding headers for the request being handled right now (Server Action,
 * RSC render or route handler), so Django records the visitor's IP, location
 * and device rather than this server's. Empty outside a request (build,
 * scheduled work). Next's own dynamic-rendering signals are rethrown, never
 * swallowed.
 */
export async function clientForwardHeaders(): Promise<Record<string, string>> {
  try {
    return forwardedClientHeaders(await headers(), env.TRUSTED_PROXY_HOPS);
  } catch (error) {
    unstable_rethrow(error);
    return {};
  }
}
