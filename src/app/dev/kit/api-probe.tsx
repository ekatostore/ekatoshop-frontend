import { publicApi, unwrap } from "@/lib/api/server";
import { isApiError } from "@/lib/api/errors";

/**
 * Phase 0 exit gate: a typed call reaches Django and comes back shaped.
 * Public endpoint, so it works before anyone signs in.
 */
export async function ApiProbe() {
  try {
    const page = (await unwrap(publicApi().GET("/api/v1/shop/campaigns/"))) as {
      count: number;
      results: { title?: string | null }[];
    };

    return (
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-body">
        <dt className="text-secondary-text">endpoint</dt>
        <dd>GET /api/v1/shop/campaigns/</dd>
        <dt className="text-secondary-text">live campaigns</dt>
        <dd>{page.count}</dd>
        <dt className="text-secondary-text">first title</dt>
        <dd>{page.results[0]?.title ?? "-"}</dd>
      </dl>
    );
  } catch (error) {
    const message = isApiError(error) ? `${error.code}: ${error.detail}` : String(error);
    return (
      <p className="font-mono text-body text-danger">
        {message}
        <span className="mt-1 block text-secondary-text">
          Is Django running on {process.env.API_BASE_URL ?? "the configured API_BASE_URL"}?
        </span>
      </p>
    );
  }
}
