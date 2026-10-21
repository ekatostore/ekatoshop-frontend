import { type NextRequest, NextResponse } from "next/server";

import { env } from "@/env";
import { forwardedClientHeaders } from "@/lib/api/client-ip";
import { getSessionToken, touchSession, type Principal } from "@/lib/auth/session";

const BASE = env.API_BASE_URL.replace(/\/$/, "");

const BLOCKED = /^auth\/(customer|staff)\/(login|signup|verify-phone|otp|start|password-reset)/;

function principalFor(path: string): Principal {
  // auth/customer/* (e.g. the customer's own sessions) is the shopper's too.
  return path.startsWith("shop/") || path.startsWith("auth/customer/") ? "customer" : "staff";
}

const SITE_ORIGIN = new URL(env.NEXT_PUBLIC_APP_URL).origin;
const UNSAFE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

async function proxy(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  // "." / ".." / empty segments would let the path be normalised past BLOCKED (or out of
  // /api/v1) once the upstream URL is built - refuse them outright.
  if (path.some((seg) => seg === "" || seg === "." || seg === ".." || /[\\/]/.test(seg))) {
    return NextResponse.json({ detail: "Not found" }, { status: 404 });
  }
  // Changes must come from this site (defence in depth on top of SameSite=Lax cookies).
  const origin = request.headers.get("origin");
  if (UNSAFE.has(request.method) && origin && origin !== SITE_ORIGIN) {
    return NextResponse.json({ detail: "Cross-site request refused." }, { status: 403 });
  }
  const joined = path.join("/");
  if (BLOCKED.test(joined)) return NextResponse.json({ detail: "Not found" }, { status: 404 });

  const principal = principalFor(joined);
  const token = await getSessionToken(principal);

  // Strip trailing slash.
  const upstream = `${BASE}/api/v1/${joined}/${request.nextUrl.search}`;

  const headers = new Headers();
  for (const name of ["accept", "content-type"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);
  // The visitor's IP and browser, so sessions show their location and device
  // rather than this server's (Django trusts these from TRUSTED_PROXY_IPS only).
  for (const [name, value] of Object.entries(forwardedClientHeaders(request.headers, env.TRUSTED_PROXY_HOPS))) {
    headers.set(name, value);
  }

  // Background polls (the notifications bell) are marked passive: Django is
  // asked not to slide the idle timeout for them, and we don't re-stamp the
  // cookie - otherwise an unattended console would never time out.
  const passive = request.headers.get("x-passive-request") === "1";
  if (passive) headers.set("X-Passive-Request", "1");

  const hasBody = !["GET", "HEAD"].includes(request.method);
  const res = await fetch(upstream, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    cache: "no-store",
    redirect: "manual",
  });

  if (token && res.ok && !passive) await touchSession(principal);

  const out = new Headers();
  for (const name of ["content-type", "content-disposition", "content-length"]) {
    const value = res.headers.get(name);
    if (value) out.set(name, value);
  }
  return new NextResponse(res.body, { status: res.status, headers: out });
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
