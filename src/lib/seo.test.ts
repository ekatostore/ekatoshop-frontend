import { describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ NEXT_PUBLIC_APP_URL: "https://ekatostore.co" }));
vi.mock("@/env", () => ({ env }));

import robots from "@/app/robots";

import { absoluteUrl, isProductionSite, jsonLd, pageMetadata } from "./seo";

describe("seo basics", () => {
  it("indexes only the live site", () => {
    env.NEXT_PUBLIC_APP_URL = "https://ekatostore.co";
    expect(isProductionSite()).toBe(true);
    const live = robots();
    expect(live.sitemap).toBe("https://ekatostore.co/sitemap.xml");
    expect(JSON.stringify(live.rules)).toContain("/ops");
    expect(JSON.stringify(live.rules)).toContain("/checkout");

    env.NEXT_PUBLIC_APP_URL = "https://staging.ekatostore.co";
    expect(isProductionSite()).toBe(false);
    expect(robots().rules).toEqual([{ userAgent: "*", disallow: "/" }]);
    env.NEXT_PUBLIC_APP_URL = "https://ekatostore.co";
  });

  it("builds canonical URLs and complete previews", () => {
    expect(absoluteUrl("/live")).toBe("https://ekatostore.co/live");
    const m = pageMetadata({ title: "Live group buys in Ghana", description: "d", path: "/live" });
    expect(m.alternates?.canonical).toBe("/live");
    expect(m.openGraph).toMatchObject({ siteName: "Ekatostore", locale: "en_GH", url: "/live" });
    // Never without a picture: Next.js replaces a parent's openGraph wholesale.
    expect((m.openGraph as { images: Array<{ url: string }> }).images[0]?.url).toBe("/opengraph-image");
  });

  it("escapes structured data so it can't close the script tag", () => {
    expect(jsonLd({ name: "</script><b>" }).__html).not.toContain("</script>");
  });
});

describe("the live site moved to ekatostore.com", () => {
  it("indexes ekatostore.com as the live site", async () => {
    env.NEXT_PUBLIC_APP_URL = "https://ekatostore.com";
    const { isProductionSite, absoluteUrl } = await import("./seo");
    expect(isProductionSite()).toBe(true);
    expect(absoluteUrl("/live")).toBe("https://ekatostore.com/live");
  });
});
