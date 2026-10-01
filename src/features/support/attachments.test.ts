import { describe, expect, it } from "vitest";

import { checkFile, fileType, MAX_BYTES } from "./attachments";

const f = (name: string, type: string, size = 1000) => ({ name, type, size });

describe("support attachments", () => {
  it("accepts the photos and PDFs the backend accepts", () => {
    expect(checkFile(f("a.jpg", "image/jpeg"))).toBeNull();
    expect(checkFile(f("a.png", "image/png"))).toBeNull();
    expect(checkFile(f("a.webp", "image/webp"))).toBeNull();
    expect(checkFile(f("receipt.pdf", "application/pdf"))).toBeNull();
  });

  it("treats iPhone HEIC photos as images even without a type", () => {
    expect(fileType(f("IMG_0042.HEIC", ""))).toBe("image/heic");
    expect(fileType(f("photo.heif", "image/heif"))).toBe("image/heic");
    expect(checkFile(f("IMG_0042.HEIC", ""))).toBeNull();
  });

  it("refuses other types and files over 10 MB", () => {
    expect(checkFile(f("clip.mp4", "video/mp4"))).toMatch(/photo .* or a PDF/);
    expect(checkFile(f("notes.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"))).not.toBeNull();
    expect(checkFile(f("big.jpg", "image/jpeg", MAX_BYTES + 1))).toMatch(/over 10 MB/);
  });
});
