import { describe, expect, it } from "vitest";

import { channelStatus } from "./channel-status";

const base = { id: "1", channel: "whatsapp" as const };

describe("channel status", () => {
  it("says when a channel has no provider", () => {
    expect(channelStatus({ ...base, is_active: false, connected: false }).label).toBe("Not connected");
    expect(channelStatus({ ...base, is_active: true, connected: false })).toEqual({ label: "On · not connected", tone: "warn" });
  });

  it("keeps the usual states for connected channels", () => {
    expect(channelStatus({ ...base, channel: "sms", is_active: true, connected: true }).label).toBe("On");
    expect(channelStatus({ ...base, channel: "email", is_active: true, connected: true, mode: "receipts_only" }).label).toBe("Receipts only");
    expect(channelStatus({ ...base, channel: "sms", is_active: false }).label).toBe("Off");
  });
});
