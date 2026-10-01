import { describe, expect, it } from "vitest";

import { inviteState } from "./invite-state";

describe("invite state", () => {
  it("offers the form for an open invite (the backend's 'invited')", () => {
    expect(inviteState("invited")).toBe("open");
  });

  it("tells used and closed invites apart", () => {
    expect(inviteState("accepted")).toBe("accepted");
    expect(inviteState("expired")).toBe("closed");
    expect(inviteState("pending")).toBe("closed");
    expect(inviteState(undefined)).toBe("closed");
  });
});
