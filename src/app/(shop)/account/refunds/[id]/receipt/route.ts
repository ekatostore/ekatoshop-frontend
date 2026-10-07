import { type NextRequest, NextResponse } from "next/server";

import { env } from "@/env";
import { getSessionToken } from "@/lib/auth/session";

/** Refund receipt PDF (completed refunds): fetched with the buyer's session and streamed back. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const site = (path: string) => new URL(path, env.NEXT_PUBLIC_APP_URL);
  const token = await getSessionToken("customer");
  if (!token) return NextResponse.redirect(site("/login?next=%2Forders"));
  try {
    const res = await fetch(`${env.API_BASE_URL.replace(/\/$/, "")}/api/v1/shop/refunds/${encodeURIComponent(id)}/receipt/pdf/`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/pdf, application/json" },
      cache: "no-store",
    });
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("pdf")) return NextResponse.redirect(site("/orders"), 303);
    return new NextResponse(res.body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": res.headers.get("content-disposition") ?? `attachment; filename="ekatostore-refund.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.redirect(site("/orders"), 303);
  }
}
