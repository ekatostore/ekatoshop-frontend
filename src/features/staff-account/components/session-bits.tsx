"use client";

import "flag-icons/css/flag-icons.min.css";

import { Bot, Laptop, MonitorSmartphone, Smartphone, Tablet } from "lucide-react";

import { cn } from "@/lib/cn";

import { type Locatable, placeOf } from "../location";
import type { DeviceKind } from "../ua";

const ICON = {
  desktop: Laptop,
  phone: Smartphone,
  tablet: Tablet,
  app: Smartphone,
  bot: Bot,
  unknown: MonitorSmartphone,
} as const;

/** Rounded device tile; green for the session you're using. */
export function DeviceIcon({ kind, current, className }: { kind: DeviceKind; current?: boolean; className?: string }) {
  const Icon = ICON[kind];
  return (
    <span
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-box",
        current ? "bg-callout-success text-signal-good" : "bg-table-head text-secondary-text",
        className,
      )}
    >
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

/**
 * "🇬🇭 Accra, GH · 41.66.200.12". The flag is decorative (the label names the
 * country); hovering shows the fuller "Accra, Greater Accra, Ghana" when the
 * backend sent it.
 */
export function PlaceLabel({
  row,
  withIp = true,
  empty = "Location unknown",
  className,
}: {
  row: Locatable;
  withIp?: boolean;
  empty?: string;
  className?: string;
}) {
  const place = placeOf(row);
  const ip = withIp ? row.ip : null;
  if (!place.label && !ip) return <span className={className}>{empty}</span>;
  return (
    <span className={cn("inline-flex min-w-0 flex-wrap items-center gap-x-1.5", className)} title={place.detail ?? undefined}>
      {place.flag ? <span className={`fi fi-${place.flag} shrink-0 rounded-[2px]`} aria-hidden /> : null}
      {place.label ? <span>{place.label}</span> : null}
      {place.label && ip ? <span aria-hidden>·</span> : null}
      {ip ? <span className="font-mono">{ip}</span> : null}
    </span>
  );
}

/**
 * Required credit for the IP-geolocation data (DB-IP Lite is CC BY 4.0), plus
 * a plain warning that city-level IP locations are approximate - mobile data
 * in particular often surfaces at the carrier's hub city.
 */
export function GeoAttribution({ className }: { className?: string }) {
  const provider = process.env.NEXT_PUBLIC_GEOIP_ATTRIBUTION ?? "dbip";
  if (provider === "none") return null;
  const link = "text-accent hover:underline";
  return (
    <p className={cn("text-caption text-muted", className)}>
      Locations are approximate, worked out from the IP address.{" "}
      {provider === "maxmind" ? (
        <>
          This product includes GeoLite2 data created by MaxMind, available from{" "}
          <a href="https://www.maxmind.com" target="_blank" rel="noopener noreferrer" className={link}>
            https://www.maxmind.com
          </a>
          .
        </>
      ) : (
        <a href="https://db-ip.com" target="_blank" rel="noopener noreferrer" className={link}>
          IP geolocation by DB-IP
        </a>
      )}
    </p>
  );
}
