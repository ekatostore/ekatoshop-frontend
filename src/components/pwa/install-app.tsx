"use client";

import { Copy, Download, MoreVertical, Share, X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";

import { type InstallGuide, installGuide } from "./install-guide";

const DISMISS_KEY = "eka-install-dismissed";
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function standalone(): boolean {
  try {
    return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

const S = ({ children }: { children: ReactNode }) => <span className="font-semibold text-ink">{children}</span>;
const ShareIcon = () => <Share className="inline size-4 align-[-0.15em]" aria-label="Share" />;
const Dots = () => <MoreVertical className="inline size-4 align-[-0.15em]" aria-label="menu" />;

/** The steps for each phone + browser (installGuide decides which). */
function Steps({ guide, ipad }: { guide: Exclude<InstallGuide, null>; ipad: boolean }) {
  switch (guide) {
    case "ios-safari":
      return (
        <ol className="mt-3 flex list-decimal flex-col gap-1.5 pl-5 text-body text-secondary-text">
          <li>Tap <ShareIcon /> <S>Share</S> {ipad ? "at the top right" : "in the bar at the bottom of Safari"}.</li>
          <li>Scroll down and tap <S>Add to Home Screen</S>.</li>
          <li>Tap <S>Add</S> - Ekatostore appears on your home screen.</li>
        </ol>
      );
    case "ios-browser":
      return (
        <ol className="mt-3 flex list-decimal flex-col gap-1.5 pl-5 text-body text-secondary-text">
          <li>Tap <ShareIcon /> <S>Share</S> in the address bar.</li>
          <li>Tap <S>Add to Home Screen</S>, then <S>Add</S>.</li>
        </ol>
      );
    case "ios-open-safari":
      return <p className="mt-3 text-body text-secondary-text">On this iPhone, only <S>Safari</S> can add apps from websites. Copy the link, open <S>Safari</S>, paste it, then tap <ShareIcon /> <S>Share</S> → <S>Add to Home Screen</S>.</p>;
    case "in-app":
      return <p className="mt-3 text-body text-secondary-text">You’re in an app’s built-in browser, which can’t install apps. Open this page in <S>Safari</S> or <S>Chrome</S> (tap the menu → <S>Open in browser</S>, or copy the link).</p>;
    case "android-samsung":
      return (
        <ol className="mt-3 flex list-decimal flex-col gap-1.5 pl-5 text-body text-secondary-text">
          <li>Tap the <S>menu</S> (☰) at the bottom right.</li>
          <li>Tap <S>Add page to</S> → <S>Home screen</S>.</li>
        </ol>
      );
    case "android-firefox":
      return (
        <ol className="mt-3 flex list-decimal flex-col gap-1.5 pl-5 text-body text-secondary-text">
          <li>Tap <Dots /> <S>menu</S>.</li>
          <li>Tap <S>Install</S> (or <S>Add to Home screen</S>).</li>
        </ol>
      );
    case "android-chrome":
      return (
        <ol className="mt-3 flex list-decimal flex-col gap-1.5 pl-5 text-body text-secondary-text">
          <li>Tap <Dots /> <S>menu</S> at the top right.</li>
          <li>Tap <S>Install app</S> or <S>Add to Home screen</S>, then <S>Install</S>/<S>Add</S>.</li>
        </ol>
      );
  }
}

/**
 * "Get the Ekatostore app". The browser's own one-tap prompt where it exists
 * (Android Chrome, Edge, desktop Chrome); otherwise clear steps for this phone
 * and browser - including older iPhones (Safari only before iOS 16.4) and
 * in-app browsers. Hidden once installed. `dismissible` (banner): hides 30 days.
 */
export function InstallApp({ dismissible = false, className }: { dismissible?: boolean; className?: string }) {
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [guide, setGuide] = useState<InstallGuide>(null);
  const [ipad, setIpad] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (standalone()) return;
    try {
      if (dismissible && Date.now() - Number(localStorage.getItem(DISMISS_KEY) ?? 0) < 30 * 86_400_000) return;
    } catch {
      /* private mode */
    }
    const ua = navigator.userAgent;
    const touchMac = /Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
    const g = installGuide(ua, touchMac);
    setIpad(/iPad/.test(ua) || touchMac);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallEvent);
      setShow(true);
    };
    const onInstalled = () => setShow(false);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    // iOS and in-app browsers never get a prompt: show their steps at once. Android waits a
    // moment for the browser's own prompt before falling back to the menu steps.
    let timer = 0;
    if (g && !g.startsWith("android")) {
      setGuide(g);
      setShow(true);
    } else if (g) {
      timer = window.setTimeout(() => {
        setGuide(g);
        setShow(true);
      }, 3000);
    }
    return () => {
      window.clearTimeout(timer);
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
    if (!evt) return;
    await evt.prompt();
    if ((await evt.userChoice).outcome === "accepted") setShow(false);
    setEvt(null);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied");
    } catch {
      toast.message(window.location.href);
    }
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
      {evt ? (
        <button type="button" onClick={() => void install()} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-btn bg-primary font-semibold text-body text-primary-foreground">
          <Download className="size-4" aria-hidden /> Install app
        </button>
      ) : guide ? (
        <>
          <Steps guide={guide} ipad={ipad} />
          {guide === "ios-open-safari" || guide === "in-app" ? (
            <button type="button" onClick={() => void copy()} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-btn border border-border-card font-semibold text-body text-ink">
              <Copy className="size-4" aria-hidden /> Copy link
            </button>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
