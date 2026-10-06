"use client";

import { Download, Share, X } from "lucide-react";
import { useEffect, useState } from "react";

const DISMISS_KEY = "eka-install-dismissed";
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function standalone(): boolean {
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);

/**
 * "Install the app": Android/desktop Chrome use the browser's own prompt; iPhone
 * Safari gets the two steps (Share -> Add to Home Screen). Hidden once installed.
 * `dismissible` (banner use): "x" hides it for 30 days.
 */
export function InstallApp({ dismissible = false, className }: { dismissible?: boolean; className?: string }) {
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);
  const [steps, setSteps] = useState(false);

  useEffect(() => {
    if (standalone()) return;
    try {
      const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
      if (dismissible && Date.now() - at < 30 * 86_400_000) return;
    } catch {
      /* private mode */
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallEvent);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    if (isIos()) {
      setIos(true);
      setShow(true);
    }
    const onInstalled = () => setShow(false);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [dismissible]);

  if (!show) return null;
  const dismiss = () => {
    setShow(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* private mode */
    }
  };
  const install = async () => {
    if (evt) {
      await evt.prompt();
      const choice = await evt.userChoice;
      if (choice.outcome === "accepted") setShow(false);
      setEvt(null);
    } else if (ios) setSteps((s) => !s);
  };

  return (
    <section aria-label="Install the app" className={`rounded-card border border-border-card bg-surface p-4 ${className ?? ""}`}>
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- local brand icon */}
        <img src="/brand/ekatostore-icon-192.png" alt="" className="size-10 shrink-0 rounded-[10px]" />
        <div className="min-w-0 flex-1">
          <p className="font-bold text-body text-ink">Get the Ekatostore app</p>
          <p className="text-caption text-secondary-text">Opens full screen from your home screen - quick to reach, light on data.</p>
        </div>
        {dismissible ? (
          <button type="button" onClick={dismiss} aria-label="Not now" className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-background-modal">
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>
      <button type="button" onClick={() => void install()} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-btn bg-primary font-semibold text-body text-primary-foreground">
        <Download className="size-4" aria-hidden /> {ios ? "How to install" : "Install app"}
      </button>
      {steps ? (
        <ol className="mt-3 flex list-decimal flex-col gap-1.5 pl-5 text-body text-ink">
          <li>
            Tap <Share className="inline size-4 align-[-0.15em]" aria-label="Share" /> at the bottom of Safari.
          </li>
          <li>Choose <span className="font-semibold">Add to Home Screen</span>, then <span className="font-semibold">Add</span>.</li>
        </ol>
      ) : null}
    </section>
  );
}
