"use client";

import * as Sentry from "@sentry/nextjs";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Theme = "light" | "dark" | "system";

const STORAGE_KEY = "eka-theme";

interface ThemeCtx {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeCtx | null>(null);

function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyTheme(theme: Theme): void {
  const dark = theme === "dark" || (theme === "system" && systemPrefersDark());
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";   // native scrollbars and form controls follow at once
}

function readStored(): Theme {
  try {
    const t = localStorage.getItem(STORAGE_KEY);
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

/**
 * light / dark / system theming via a small context. The class is set pre-paint
 * by `themeInitScript` (in <head>); this keeps it in sync, follows the OS while
 * on "system", and follows changes made in other tabs.
 *
 * `theme` starts as null = "not read yet": nothing is applied until the stored
 * choice is known. (Starting at "system" applied the OS theme for one frame
 * before the stored choice - a flash whenever the two differ.)
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme | null>(null);

  useEffect(() => {
    setThemeState(readStored());
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setThemeState(readStored());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (theme === null) return;   // the init script already applied the stored theme
    applyTheme(theme);
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  function setTheme(next: Theme) {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // storage unavailable - theme still applies for this session
    }
    setThemeState(next);
  }

  return <ThemeContext.Provider value={{ theme: theme ?? "system", setTheme }}>{children}</ThemeContext.Provider>;
}

/**
 * Without the provider (it should never happen - the root layout wraps everything - but one
 * render did, likely mid-deploy) the toggle still works instead of crashing the page: read
 * "system", and setTheme saves + applies directly. Reported once, as a warning, with the page.
 */
let reportedMissing = false;
const FALLBACK: ThemeCtx = {
  theme: "system",
  setTheme(next) {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // storage unavailable
    }
    if (typeof document !== "undefined") applyTheme(next);
  },
};

export function useTheme(): ThemeCtx {
  const ctx = useContext(ThemeContext);
  if (ctx) return ctx;
  if (!reportedMissing) {
    reportedMissing = true;
    Sentry.captureMessage("useTheme rendered outside ThemeProvider (fallback used)", "warning");
  }
  return FALLBACK;
}

/** Runs before anything paints (inline in <head>): applies the stored theme so the first frame is already right. */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('${STORAGE_KEY}')||'system';var d=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;
