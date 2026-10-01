import { describe, expect, it } from "vitest";

import { bodiesByChannel, hasWording, pickTranslation } from "./translations";
import type { TemplateTranslation } from "./types";

const t = (id: string, language: string, channel: TemplateTranslation["channel"], body: string): TemplateTranslation => ({ id, template: "x", language, channel, body });
const rows = [t("1", "en", null, "shared en"), t("2", "en", "sms", "sms en"), t("3", "tw", "push", "push tw")];

describe("pickTranslation", () => {
  it("prefers the exact language + channel", () => {
    expect(pickTranslation(rows, "en", "sms")).toEqual({ translation: rows[1], exact: true });
  });
  it("falls back to the language's shared wording", () => {
    expect(pickTranslation(rows, "en", "push")).toEqual({ translation: rows[0], exact: false });
  });
  it("finds nothing when the language has neither", () => {
    expect(pickTranslation(rows, "tw", "sms")).toEqual({ translation: null, exact: false });
    expect(hasWording(rows, "tw", "push")).toBe(true);
  });
  it("builds per-channel bodies for the nudge composer", () => {
    expect(bodiesByChannel(rows, "en", ["sms", "push", "whatsapp"])).toEqual({ sms: "sms en", push: "shared en", whatsapp: "shared en" });
  });
});
