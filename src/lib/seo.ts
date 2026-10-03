import type { Metadata } from "next";

import { env } from "@/env";

/**
 * Search-engine basics in one place. Pages build their metadata with
 * pageMetadata() so every public page gets a canonical URL, a description and
 * a social preview (WhatsApp, Facebook, X) with the site name and locale -
 * Next.js replaces a parent's openGraph wholesale, so it's rebuilt each time.
 */
export const SITE_NAME = "Ekatostore";
export const SITE_LOCALE = "en_GH";
export const DEFAULT_DESCRIPTION =
  "Buy phones, laptops and appliances in Ghana at import prices by joining a group buy. Duty included, pay with MoMo or card, and get a full refund if the group doesn’t fill.";

// The live site: ekatostore.com (ekatostore.co, the previous domain, redirects to it).
const PRODUCTION_HOSTS = new Set(["ekatostore.com", "www.ekatostore.com", "ekatostore.co", "www.ekatostore.co"]);

export function siteUrl(): string {
  return env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
}

export function absoluteUrl(path: string): string {
  return path.startsWith("http") ? path : `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Only the live site is indexed: staging, previews and localhost never compete with it in search. */
export function isProductionSite(): boolean {
  try {
    return PRODUCTION_HOSTS.has(new URL(env.NEXT_PUBLIC_APP_URL).host);
  } catch {
    return false;
  }
}

/** For pages that should never appear in search: accounts, checkout, sign-in. */
export const NOINDEX: Metadata["robots"] = { index: false, follow: false };

/**
 * The default link preview (src/app/opengraph-image.tsx). Pages pass it
 * explicitly: Next.js replaces a parent's openGraph wholesale, so a page that
 * sets openGraph without images would otherwise lose the preview picture.
 */
export const DEFAULT_OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Ekatostore: buy together, pay import prices" };

export function pageMetadata({
  title,
  description,
  path,
  images,
  absoluteTitle = false,
  type = "website",
}: {
  title: string;
  description: string;
  /** Canonical path, e.g. "/live" - filters and tracking parameters are dropped. */
  path: string;
  images?: string[];
  absoluteTitle?: boolean;
  type?: "website" | "article";
}): Metadata {
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: SITE_NAME,
      locale: SITE_LOCALE,
      type,
      images: images?.length ? images : [DEFAULT_OG_IMAGE],
    },
    twitter: { card: "summary_large_image", title, description, images: images?.length ? images : [DEFAULT_OG_IMAGE.url] },
  };
}

/** Structured data for <script type="application/ld+json">; "<" escaped so data can't close the tag. */
export function jsonLd(data: unknown): { __html: string } {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}
