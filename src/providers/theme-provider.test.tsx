import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";

import { ThemeProvider } from "./theme-provider";

/** Stored choice and OS setting disagree - the case that flashed. */
function setup(stored: "dark" | "light", osDark: boolean) {
  localStorage.setItem("eka-theme", stored);
  window.matchMedia = vi.fn().mockReturnValue({ matches: osDark, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  // What the <head> script did before React loaded:
  document.documentElement.classList.toggle("dark", stored === "dark");
}

describe("theme on reload", () => {
  let toggle: MockInstance<DOMTokenList["toggle"]>;
  beforeEach(() => {
    toggle = vi.spyOn(document.documentElement.classList, "toggle");
  });
  afterEach(() => {
    toggle.mockRestore();
    localStorage.clear();
    document.documentElement.classList.remove("dark");
  });

  it("never applies the OS theme over a stored dark choice", () => {
    setup("dark", false);
    render(<ThemeProvider>page</ThemeProvider>);
    expect(toggle).not.toHaveBeenCalledWith("dark", false);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("never applies the OS theme over a stored light choice", () => {
    setup("light", true);
    render(<ThemeProvider>page</ThemeProvider>);
    expect(toggle).not.toHaveBeenCalledWith("dark", true);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});
