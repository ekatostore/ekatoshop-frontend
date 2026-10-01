import { describe, expect, it } from "vitest";

import { revokedCount, sessionsProtected, staffRevokeAllPath, staffSessionPath } from "./staff-sessions";

describe("staff sessions admin", () => {
  it("builds the endpoints", () => {
    expect(staffSessionPath("u1", "s/2")).toBe("/api/v1/auth/staff/users/u1/sessions/s%2F2/");
    expect(staffRevokeAllPath("u1")).toBe("/api/v1/auth/staff/users/u1/sessions/revoke-all/");
  });

  it("only lets an Owner sign out Owners and money roles", () => {
    expect(sessionsProtected({ name: "Owner" }, false)).toBe(true);
    expect(sessionsProtected({ name: "Finance" }, false)).toBe(true);
    expect(sessionsProtected({ name: "Ops lead", can_move_money: true }, false)).toBe(true);
    expect(sessionsProtected({ name: "Ops" }, false)).toBe(false);
    expect(sessionsProtected({ name: "Finance" }, true)).toBe(false);
    expect(sessionsProtected(null, false)).toBe(false);
  });

  it("reads the revoked count whatever the key", () => {
    expect(revokedCount({ revoked: 3 })).toBe(3);
    expect(revokedCount({ sessions_revoked: 1 })).toBe(1);
    expect(revokedCount(undefined)).toBeNull();
  });
});
