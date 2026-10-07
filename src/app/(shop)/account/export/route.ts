import { NextResponse } from "next/server";

import { rawServerJson } from "@/lib/api/raw-server";

/** "Download my data": the backend's export as a JSON file. */
export async function GET() {
  try {
    const data = await rawServerJson<unknown>("customer", "/api/v1/shop/account/export/");
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="ekatostore-my-data.json"',
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.redirect(new URL("/login?next=%2Faccount", process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"));
  }
}
