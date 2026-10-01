import { describe, expect, it } from "vitest";

import { PDF_PROBLEM_MESSAGE, pdfProblem, pdfProblemFrom } from "./receipt-download";

describe("receipt download problems", () => {
  it("maps the backend's answer to a reason", () => {
    expect(pdfProblem(409, "not_paid")).toBe("not_paid");
    expect(pdfProblem(404)).toBe("not_found");
    expect(pdfProblem(500)).toBe("failed");
  });

  it("only accepts known codes from the URL", () => {
    expect(pdfProblemFrom("not_paid")).toBe("not_paid");
    expect(pdfProblemFrom(["failed"])).toBe("failed");
    expect(pdfProblemFrom("<b>hi</b>")).toBeNull();
    expect(pdfProblemFrom(undefined)).toBeNull();
    expect(PDF_PROBLEM_MESSAGE.not_paid).toContain("paid");
  });
});
