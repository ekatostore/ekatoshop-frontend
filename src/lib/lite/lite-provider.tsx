"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";

import { LITE_COOKIE, LITE_PREF_KEY, type LitePref } from "./lite";

interface LiteCtx {
  lite: boolean;
  pref: LitePref;
  setPref: (p: LitePref) => void;
}
const Ctx = createContext<LiteCtx>({ lite: false, pref: "auto", setPref: () => undefined });

type Conn = { saveData?: boolean; effectiveType?: string; addEventListener?: (t: string, f: () => void) => void; removeEventListener?: (t: string, f: () => void) => void };
const conn = () => (typeof navigator !== "undefined" ? ((navigator as Navigator & { connection?: Conn }).connection ?? null) : null);
const slow = () => {
  const c = conn();
  return Boolean(c?.saveData) || /2g|3g/.test(c?.effectiveType ?? "");
};

/** Lite mode for the shop. `initial` comes from the server (cookie), so both sides agree. */
export function LiteProvider({ initial, children }: { initial: boolean; children: ReactNode }) {
  const [pref, setPrefState] = useState<LitePref>("auto");
  const [auto, setAuto] = useState(initial);
  const lite = pref === "on" || (pref === "auto" && auto);

  useEffect(() => {
    try {
      const p = localStorage.getItem(LITE_PREF_KEY);
      if (p === "on" || p === "off" || p === "auto") setPrefState(p);
    } catch {
      /* private mode */
    }
    const c = conn();
    const onChange = () => setAuto(slow());
    c?.addEventListener?.("change", onChange);
    return () => c?.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-lite", lite ? "1" : "0");
    document.cookie = `${LITE_COOKIE}=${lite ? "1" : "0"};path=/;max-age=2592000;samesite=lax`;
  }, [lite]);

  const setPref = useCallback((p: LitePref) => {
    setPrefState(p);
    try {
      localStorage.setItem(LITE_PREF_KEY, p);
    } catch {
      /* private mode */
    }
  }, []);

  return <Ctx.Provider value={{ lite, pref, setPref }}>{children}</Ctx.Provider>;
}

export function useLite() {
  return useContext(Ctx);
}
