import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useTypingSignal } from "./use-typing";

describe("typing signal", () => {
  const fetchMock = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
  const sent = () => fetchMock.mock.calls.map((c) => JSON.parse(String((c as unknown as [string, RequestInit])[1].body)).typing);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-05T12:00:00Z"));
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("sends 'typing' at most every 3 seconds, not on every keystroke", () => {
    const { result } = renderHook(() => useTypingSignal("/t/"));
    act(() => {
      result.current.onDraft("H");
      result.current.onDraft("He");
      result.current.onDraft("Hel");
    });
    expect(sent()).toEqual([true]);
    act(() => {
      vi.advanceTimersByTime(3100);
      result.current.onDraft("Hell");
    });
    expect(sent()).toEqual([true, true]);
  });

  it("sends one 'stopped' when the box is emptied or the message is sent", () => {
    const { result } = renderHook(() => useTypingSignal("/t/"));
    act(() => {
      result.current.onDraft("Hello");
      result.current.stop();
      result.current.stop(); // already stopped: nothing more
    });
    expect(sent()).toEqual([true, false]);
    act(() => {
      result.current.onDraft("Again");
      result.current.onDraft("");
    });
    expect(sent()).toEqual([true, false, true, false]);
  });
});
