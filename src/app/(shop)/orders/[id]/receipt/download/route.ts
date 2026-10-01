import { type NextRequest, NextResponse } from "next/server";

import { env } from "@/env";
import { getSessionToken } from "@/lib/auth/session";

/**
 * Receipt PDF (A12) as a download. Fetched server-side with the buyer's session
 * (the /api/v1 proxy always adds a trailing slash, and the PDF's URL may not
 * have one), then streamed back with the backend's filename.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getSessionToken("customer");
  if (!token) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(`/orders/${id}/receipt`)}`, request.url));

  const base = env.API_BASE_URL.replace(/\/$/, "");
  for (const suffix of ["receipt.pdf", "receipt.pdf/"]) {
    const res = await fetch(`${base}/api/v1/shop/orders/${encodeURIComponent(id)}/${suffix}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/pdf" },
      cache: "no-store",
      redirect: "manual",
    });
    if (res.status === 404 || res.status === 301 || res.status === 308) continue;
    if (!res.ok) return NextResponse.json({ detail: "We couldn’t prepare the PDF. Try again in a moment." }, { status: res.status >= 500 ? 502 : res.status });
    const headers = new Headers({
      "content-type": res.headers.get("content-type") ?? "application/pdf",
      "content-disposition": res.headers.get("content-disposition") ?? `attachment; filename="receipt-${id}.pdf"`,
      "cache-control": "private, no-store",
    });
    const length = res.headers.get("content-length");
    if (length) headers.set("content-length", length);
    return new NextResponse(res.body, { status: 200, headers });
  }
  return NextResponse.json({ detail: "Receipt not found." }, { status: 404 });
}
