"use client";

import { usePathname } from "next/navigation";

import { NotFoundView } from "./not-found-view";

/** Site-wide 404: staff addresses (/ops/...) get Ops links, everyone else the shop's. */
export function PathAwareNotFound() {
  const pathname = usePathname() ?? "";
  return <NotFoundView variant={pathname === "/ops" || pathname.startsWith("/ops/") ? "ops" : "site"} />;
}
