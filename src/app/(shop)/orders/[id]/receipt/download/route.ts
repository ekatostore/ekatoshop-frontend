import { type NextRequest, NextResponse } from "next/server";

import { env } from "@/env";
import { pdfProblem } from "@/features/orders/receipt-download";
import { getSessionToken } from "@/lib/auth/session";

/**
 * Receipt PDF (A12) as a download: GET shop/orders/{id}/receipt/pdf/, fetched
 * server-side with the buyer's session and streamed back with the backend's
 * filename. If there's no PDF to give, the buyer goes back to the receipt page
 * with ?pdf=<reason> and sees why - never a bare JSON error.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getSessionToken("customer");
  // Redirects use the public address: behind Render's proxy, request.url is the
  // server's own (http://localhost:10000/...), which a browser can't reach.
  const site = (path: string) => new URL(path, env.NEXT_PUBLIC_APP_URL);
  if (!token) return NextResponse.redirect(site(`/login?next=${encodeURIComponent(`/orders/${id}/receipt`)}`));

  const back = (reason: string) => NextResponse.redirect(site(`/orders/${encodeURIComponent(id)}/receipt?pdf=${reason}`), 303);

  const base = env.API_BASE_URL.replace(/\/$/, "");
  let res: Response;
  try {
    res = await fetch(`${base}/api/v1/shop/orders/${encodeURIComponent(id)}/receipt/pdf/`, {
      // JSON too: a refusal ("not paid") comes back as JSON, and the API checks Accept.
      headers: { Authorization: `Bearer ${token}`, Accept: "application/pdf, application/json" },
      cache: "no-store",
    });
  } catch (cause) {
    console.error("[receipt] PDF request to the backend failed:", cause);
    return back("failed");
  }

  if (!res.ok) {
    const code = await res
      .json()
      .then((b: { code?: string }) => b.code ?? null)
      .catch(() => null);
    return back(pdfProblem(res.status, code));
  }

  const headers = new Headers({
    "content-type": res.headers.get("content-type") ?? "application/pdf",
    "content-disposition": res.headers.get("content-disposition") ?? `attachment; filename="receipt-${id}.pdf"`,
    "cache-control": "private, no-store",
  });
  const length = res.headers.get("content-length");
  if (length) headers.set("content-length", length);
  return new NextResponse(res.body, { status: 200, headers });
}
