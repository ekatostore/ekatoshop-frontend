"use client";

import { Download } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";

import { installGuide } from "./install-guide";
import { GUIDES, type GuideTab, StepList } from "./install-steps";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const ORDER: GuideTab[] = ["android-chrome", "ios-safari", "ios-chrome", "android-samsung", "in-app"];

/** Tabs for every phone + browser; opens on the one for this device. One-tap install where offered. */
export function InstallGuideTabs() {
  const [tab, setTab] = useState<GuideTab>("android-chrome");
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    const g = installGuide(ua, /Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1);
    const pick: Record<string, GuideTab> = {
      "ios-safari": "ios-safari", "ios-browser": "ios-chrome", "ios-open-safari": "ios-safari",
      "in-app": "in-app", "android-samsung": "android-samsung", "android-chrome": "android-chrome", "android-firefox": "android-chrome",
    };
    if (g && pick[g]) setTab(pick[g]);
    try {
      setInstalled(window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    } catch {
      /* old browsers */
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const g = GUIDES[tab];
  return (
    <div className="flex flex-col gap-4">
      {installed ? (
        <p className="rounded-card border border-border-card bg-surface px-4 py-3 text-body text-ink">You’re already using the app - nothing more to do.</p>
      ) : evt ? (
        <button
          type="button"
          onClick={async () => {
            await evt.prompt();
            if ((await evt.userChoice).outcome === "accepted") setInstalled(true);
            setEvt(null);
          }}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-primary font-bold text-body-lg text-primary-foreground"
        >
          <Download className="size-5" aria-hidden /> Install now
        </button>
      ) : null}

      <div role="tablist" aria-label="Your phone and browser" className="hide-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {ORDER.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 font-semibold text-body transition-colors",
              tab === t ? "border-ink bg-ink text-surface" : "border-border-card bg-surface text-ink hover:bg-background-modal",
            )}
          >
            {GUIDES[t].tab}
          </button>
        ))}
      </div>

      <section role="tabpanel" aria-label={g.title} className="rounded-card border border-border-card bg-surface p-5">
        <h2 className="font-bold text-body-lg text-ink">{g.title}</h2>
        {g.note ? <p className="mt-1 text-body text-secondary-text">{g.note}</p> : null}
        <StepList steps={g.steps} className="mt-4" />
      </section>

      <p className="text-caption text-muted">
        Once added, open <span className="font-semibold">Ekatostore</span> from your home screen - it opens full screen, works on weak signal, and keeps the pages you’ve seen for offline reading.
      </p>
    </div>
  );
}
