import { describe, expect, it } from "vitest";

import { beforeSend, channelFrom, cleanUrl } from "./analytics";

const O = "https://ekatostore.co";

describe("what analytics may see", () => {
  it("never sends staff, payout-link or API pages", () => {
    expect(cleanUrl("/ops/invite/abc123", O)).toBeNull();
    expect(cleanUrl("/secure/payout/tok_secret", O)).toBeNull();
    expect(cleanUrl("/api/health", O)).toBeNull();
    expect(beforeSend("event", { url: "/secure/payout/tok" })).toBeNull();
  });

  it("keeps campaign tags but strips every other query parameter", () => {
    expect(cleanUrl("/campaigns/1?utm_source=whatsapp&ref=AMA123&next=/orders", O)).toBe("/campaigns/1?utm_source=whatsapp");
    expect(cleanUrl(`${O}/login?next=%2Faccount`, O)).toBe(`${O}/login`);
  });

  it("cuts other sites' referrers to their origin", () => {
    expect(cleanUrl("https://www.google.com/search?q=laptop+price", O)).toBe("https://www.google.com");
    expect(beforeSend("pageview", { url: "/live", referrer: `${O}/secure/payout/tok` })?.referrer).toBe(O);
  });
});

describe("traffic source for the funnel", () => {
  const ch = (search: string, referrer = "") => channelFrom({ search, referrer, ownOrigin: O });

  it("prefers the campaign tag, then a referral link, then the referring site", () => {
    expect(ch("?utm_source=Facebook_Ads")).toBe("facebook_ads");
    expect(ch("?ref=AMA123")).toBe("referral");
    expect(ch("", "https://l.wa.me/")).toBe("whatsapp");
    expect(ch("", "https://www.google.com.gh/")).toBe("search");
    expect(ch("", "https://blog.example.com/post")).toBe("other_site");
    expect(ch("", `${O}/live`)).toBe("organic");
    expect(ch("")).toBe("organic");
  });
});
