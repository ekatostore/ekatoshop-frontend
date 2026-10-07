import "@/lib/zod-setup"; // first: Zod without the 'unsafe-eval' probe (see the file)
import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

/**
 * Validated, typed environment. Importing a server var from a client
 * component throws at build time, which is exactly what we want for
 * API_BASE_URL (the browser must never talk to Django directly).
 */
export const env = createEnv({
  server: {
    // Must start with http:// or https:// - a bare "ekatostore-api:10000" parses as a URL
    // with the made-up scheme "ekatostore-api:", and every backend call would then fail.
    API_BASE_URL: z.url({ protocol: /^https?$/, error: "API_BASE_URL must start with http:// or https:// (e.g. http://ekatostore-api:10000)." }),
    API_SCHEMA_URL: z.url().optional(),
    CUSTOMER_SESSION_MAX_AGE_DAYS: z.coerce.number().int().positive().default(30),
    /** Proxies in front of Next that append to X-Forwarded-For (see lib/api/client-ip). */
    TRUSTED_PROXY_HOPS: z.coerce.number().int().min(1).max(10).default(1),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  },
  client: {
    NEXT_PUBLIC_APP_URL: z.url(),
    /** Whose IP-geolocation data the backend uses - decides the attribution line. */
    NEXT_PUBLIC_GEOIP_ATTRIBUTION: z.enum(["dbip", "maxmind", "none"]).default("dbip"),
    /** Umami Cloud website ID; analytics is off while blank. */
    NEXT_PUBLIC_UMAMI_WEBSITE_ID: z.string().optional(),
    NEXT_PUBLIC_UMAMI_SCRIPT_URL: z.string().url().default("https://cloud.umami.is/script.js"),
    /**
     * Support contacts for signed-out buyers ("Chat with support", "Get help
     * signing in"). Fallbacks until the backend serves GET shop/config/ (gap C7).
     * WhatsApp in international digits, e.g. 233245517788.
     */
    NEXT_PUBLIC_SUPPORT_WHATSAPP: z.string().regex(/^\d{8,15}$/).optional(),
    NEXT_PUBLIC_SUPPORT_EMAIL: z.email().optional(),
    /** Support phone for "Call …" buttons, digits with country code (e.g. 233302901188). */
    NEXT_PUBLIC_SUPPORT_PHONE: z.string().regex(/^\d{8,15}$/).optional(),
    /** Public group-buy terms page. The link is plain text until it's set. */
    NEXT_PUBLIC_TERMS_URL: z.url().optional(),
    /** Paystack "Pay with Transfer" in checkout. Turn on once Paystack enables it for the Ghana account. */
    NEXT_PUBLIC_PAY_WITH_TRANSFER: z.enum(["on", "off"]).default("off"),
    /**
     * Cloudflare Turnstile public site key. Optional: the backend also sends it
     * with every 428 challenge. Dev/test key that always passes: 1x00000000000000000000AA.
     */
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().optional(),
  },
  runtimeEnv: {
    API_BASE_URL: process.env.API_BASE_URL,
    API_SCHEMA_URL: process.env.API_SCHEMA_URL,
    CUSTOMER_SESSION_MAX_AGE_DAYS: process.env.CUSTOMER_SESSION_MAX_AGE_DAYS,
    TRUSTED_PROXY_HOPS: process.env.TRUSTED_PROXY_HOPS,
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_GEOIP_ATTRIBUTION: process.env.NEXT_PUBLIC_GEOIP_ATTRIBUTION,
    NEXT_PUBLIC_UMAMI_WEBSITE_ID: process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID,
    NEXT_PUBLIC_UMAMI_SCRIPT_URL: process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL,
    NEXT_PUBLIC_SUPPORT_WHATSAPP: process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP,
    NEXT_PUBLIC_SUPPORT_EMAIL: process.env.NEXT_PUBLIC_SUPPORT_EMAIL,
    NEXT_PUBLIC_SUPPORT_PHONE: process.env.NEXT_PUBLIC_SUPPORT_PHONE,
    NEXT_PUBLIC_TERMS_URL: process.env.NEXT_PUBLIC_TERMS_URL,
    NEXT_PUBLIC_PAY_WITH_TRANSFER: process.env.NEXT_PUBLIC_PAY_WITH_TRANSFER,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
  },
  emptyStringAsUndefined: true,
});
