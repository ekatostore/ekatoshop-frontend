import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// vi.mock is hoisted above everything, so the spy must be hoisted with it.
const { captureMessage } = vi.hoisted(() => ({ captureMessage: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureMessage }));

import { useTheme } from "./theme-provider";

describe("useTheme without its provider", () => {
  it("doesn't crash the page: falls back, still works, and reports once", () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe("system");
    result.current.setTheme("dark");
    expect(localStorage.getItem("eka-theme")).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    renderHook(() => useTheme());
    expect(captureMessage).toHaveBeenCalledTimes(1);
  });
});
