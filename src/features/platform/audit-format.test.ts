import { describe, expect, it } from "vitest";

import { auditActor, auditSummary, auditTargetHref, auditTargetLabel, auditTone, humanizeAction } from "./audit-format";

describe("humanizeAction", () => {
  it("turns codes into sentence case, keeping acronyms", () => {
    expect(humanizeAction("refund.process_failed")).toBe("Refund process failed");
    expect(humanizeAction("po.issue")).toBe("PO issue");
    expect(humanizeAction("staff_order")).toBe("Staff order");
    expect(humanizeAction("settings.update-refund:sla")).toBe("Settings update refund SLA");
    expect(humanizeAction("  ")).toBe("Unknown action");
  });
});

describe("auditSummary", () => {
  it("prefers the server's sentence", () => {
    expect(auditSummary({ action: "po.issue", summary: "Released ₵97,240 and issued PO" })).toBe("Released ₵97,240 and issued PO");
  });
  it("falls back to the humanised code", () => {
    expect(auditSummary({ action: "po.issue", summary: "  " })).toBe("PO issue");
    expect(auditSummary({ action: "po.issue" })).toBe("PO issue");
  });
});

describe("auditTone", () => {
  it("uses the server's tone when sent", () => {
    expect(auditTone({ action: "refund.process_failed", tone: "neutral" })).toBe("neutral");
  });
  it("marks failures red and releases green, nothing else", () => {
    expect(auditTone({ action: "refund.process_failed" })).toBe("bad");
    expect(auditTone({ action: "transfer.reversed" })).toBe("bad");
    expect(auditTone({ action: "number.rejected" })).toBe("bad");
    expect(auditTone({ action: "escrow.release" })).toBe("good");
    expect(auditTone({ action: "campaign.cancel" })).toBe("neutral");
    expect(auditTone({ action: "staff.suspend" })).toBe("neutral");
  });
});

describe("auditActor", () => {
  it("shows the name, System for jobs, and a fallback for a nameless person", () => {
    expect(auditActor({ actor: "u1", actor_name: "Kwesi Otoo" })).toEqual({ label: "Kwesi Otoo", isSystem: false });
    expect(auditActor({ actor: null, actor_name: null })).toEqual({ label: "System", isSystem: true });
    expect(auditActor({ actor: "u1", actor_name: "" })).toEqual({ label: "Staff member", isSystem: false });
  });
});

describe("audit targets", () => {
  it("labels by ref, else by type", () => {
    expect(auditTargetLabel({ target_ref: "PO-0489", target_type: "purchase_order" })).toBe("PO-0489");
    expect(auditTargetLabel({ target_ref: "", target_type: "settings" })).toBe("Settings");
    expect(auditTargetLabel({ target_ref: "", target_type: "" })).toBeNull();
  });
  it("links to the object", () => {
    expect(auditTargetHref({ target_type: "purchase_order", target_id: "abc", target_ref: "PO-0489" })).toBe("/ops/fulfillment/purchase-orders/abc");
    expect(auditTargetHref({ target_type: "settings", target_id: null, target_ref: "refund" })).toBe("/ops/settings?tab=refunds");
  });
});
