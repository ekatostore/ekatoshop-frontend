import { describe, expect, it } from "vitest";

import { ALERTS, channelEnabled, defaultPrefs, isOn, setCell, visibleAlerts } from "./notification-prefs";
import { anyGeolocated, placeOf, placeText } from "./location";
import { describeDevice, fromApiAccount, fromApiSession, lastUsedLabel, sessionDevice } from "./ua";

describe("device labels", () => {
  it("describes browsers and the ops app", () => {
    expect(describeDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/128.0 Safari/537.36").label).toBe("Mac · Chrome");
    expect(describeDevice("Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/128 Safari/537.36 Edg/128.0").label).toBe("Windows PC · Edge");
    expect(describeDevice("EkatostoreOps/2.1 (iPhone; iOS 17)")).toEqual({ label: "iPhone · Ekatostore Ops", kind: "app" });
    // Builds from before the rename still identify as EkatoshopOps.
    expect(describeDevice("EkatoshopOps/2.0 (Android 14; SM-A155F)").kind).toBe("app");
  });

  it("prefers the backend's parsed device over the user-agent guess", () => {
    expect(
      sessionDevice({
        device: "Ekatostore Ops 1.4.0 · SM-A155F · Android 14",
        device_info: { type: "app" },
        user_agent: "EkatostoreOps/1.4.0 (Android 14; SM-A155F)",
      }),
    ).toEqual({ label: "Ekatostore Ops 1.4.0 · SM-A155F · Android 14", kind: "app" });
    expect(sessionDevice({ device: "Apple iPhone · Mobile Safari 17 · iOS 17.5", device_info: { type: "mobile" } }).kind).toBe("phone");
    expect(sessionDevice({ device_info: { type: "bot" }, user_agent: "curl/8.4" }).kind).toBe("bot");
    expect(sessionDevice({ user_agent: "" })).toEqual({ label: "Unknown device", kind: "unknown" });
  });

  it("maps an API session", () => {
    const s = fromApiSession({
      id: "s1",
      ip: "41.66.200.12",
      user_agent: "ua",
      current: false,
      last_active_at: "2026-09-27T10:00:00Z",
      created_at: "2026-09-26T10:00:00Z",
      location: "Accra, GH",
      location_info: { label: "Accra, GH", country_code: "GH" },
    });
    expect(s.last_used).toBe("2026-09-27T10:00:00Z");
    expect(s.location_info?.country_code).toBe("GH");
    expect(s.device).toBeNull();
  });

  it("labels last use relative to now", () => {
    const now = new Date("2026-09-27T12:00:00Z");
    expect(lastUsedLabel("2026-09-27T10:00:00Z", false, now)).toBe("2 hours ago");
    expect(lastUsedLabel("2026-09-24T12:00:00Z", false, now)).toBe("3 days ago");
    expect(lastUsedLabel("2026-09-01T12:00:00Z", false, now)).toBe("1 Sep");
    expect(lastUsedLabel("2026-09-01T12:00:00Z", true, now)).toBe("This session");
  });
});

describe("session locations", () => {
  it("reads full and stored locations", () => {
    const full = placeOf({
      location: "Accra, GH",
      location_info: { label: "Accra, GH", city: "Accra", region: "Greater Accra", country: "Ghana", country_code: "GH" },
    });
    expect(full).toEqual({ label: "Accra, GH", flag: "gh", detail: "Accra, Greater Accra, Ghana", local: false });
    expect(placeOf({ location: "Kumasi, GH", country_code: "GH" }).flag).toBe("gh");
    expect(placeOf({ location: "Local network" })).toMatchObject({ local: true, flag: null });
    expect(placeOf({ location: null }).label).toBeNull();
  });

  it("formats a one-line place and knows when attribution applies", () => {
    expect(placeText({ location: "Accra, GH", ip: "41.66.200.12" })).toBe("Accra, GH · 41.66.200.12");
    expect(placeText({ location: null, ip: null })).toBe("Location unknown");
    expect(anyGeolocated([{ location: "Local network" }, { location: null }])).toBe(false);
    expect(anyGeolocated([{ location: "Local network" }, { location: "Accra, GH" }])).toBe(true);
  });
});

describe("my notification prefs", () => {
  it("lists only alerts the role can see", () => {
    const vis = visibleAlerts((a) => a !== "refunds_payouts" && a !== "ledger_finance");
    expect(vis.some((a) => a.group === "Money")).toBe(false);
    expect(vis.some((a) => a.key === "new_sign_in")).toBe(true);
  });

  it("gates PO alerts on purchase_orders, not shipments", () => {
    const keys = (areas: string[]) => visibleAlerts((a) => areas.includes(a)).map((x) => x.key);
    const shipmentsOnly = keys(["shipments"]);
    expect(shipmentsOnly).toContain("shipment_exception");
    expect(shipmentsOnly).not.toContain("moq_action");
    expect(shipmentsOnly).not.toContain("po_overdue");
    const posOnly = keys(["purchase_orders"]);
    expect(posOnly).toContain("moq_action");
    expect(posOnly).toContain("po_overdue");
    expect(posOnly).not.toContain("shipment_exception");
  });

  it("keeps the security email on", () => {
    const p = defaultPrefs(false, true);
    const sec = ALERTS.find((a) => a.key === "new_sign_in")!;
    expect(p.channels.push).toBe(false);
    expect(setCell(p, sec, "email", false)).toBe(p);
    expect(isOn(p, sec, "email")).toBe(true);
    expect(channelEnabled(p, "badge")).toBe(true);
  });
});

describe("the full account payload (GET ops/me/account/)", () => {
  it("maps its sessions like every other session list, so each has last_used", () => {
    const account = fromApiAccount({
      full_name: "Ama Owner",
      email: "ama@ekatostore.co",
      role: "Owner",
      language: "en",
      timezone: "Africa/Accra",
      two_factor: { method: "none", active: false, backup_codes_remaining: 0, backup_codes_total: 10, required: false },
      sessions: [
        { id: "s1", ip: "41.66.200.12", user_agent: "Chrome", created_at: "2026-10-01T18:00:00Z", last_active_at: "2026-10-01T19:00:00Z", current: true },
        { id: "s2", ip: "102.176.1.1", user_agent: "Safari", created_at: "2026-10-01T10:00:00Z", last_active_at: "2026-10-01T12:00:00Z", current: false },
      ],
    } as never);
    expect(account.sessions.map((s) => s.last_used)).toEqual(["2026-10-01T19:00:00Z", "2026-10-01T12:00:00Z"]);
  });

  it("never crashes on a missing or bad date - it says Unknown", () => {
    expect(lastUsedLabel(undefined, false)).toBe("Unknown");
    expect(lastUsedLabel("not a date", false)).toBe("Unknown");
    expect(lastUsedLabel(undefined, true)).toBe("This session");
  });
});
