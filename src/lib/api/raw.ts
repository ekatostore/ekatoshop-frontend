/**
 * Raw JSON helpers for endpoints that are not in the generated OpenAPI schema
 * yet (global search, report drill-downs, staff sessions, customer addresses,
 * product requests). Everything else must go through `openapi-fetch` so the
 * types stay generated - reach for this only while the backend contract is
 * still landing, then delete the call site's helper usage after `api:sync`.
 *
 * Browser side only: same-origin, so the BFF route handler attaches the
 * bearer token from the httpOnly cookie exactly as it does for typed calls.
 */
export async function rawJson<T>(
  path: string,
  init?: RequestInit & { query?: Record<string, string | number | undefined> },
): Promise<T> {
  const { query, ...rest } = init ?? {};
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const qs = search.toString();

  const response = await fetch(`${path}${qs ? `?${qs}` : ""}`, {
    ...rest,
    headers: {
      Accept: "application/json",
      ...(rest.body ? { "Content-Type": "application/json" } : {}),
      ...rest.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
