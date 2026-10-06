import { MoreHorizontal, MoreVertical, Share } from "lucide-react";
import type { ReactNode } from "react";

/** Install steps, written once: used by the install card and the /install guide. */
const B = ({ children }: { children: ReactNode }) => <span className="font-semibold text-ink">{children}</span>;
const ShareIcon = () => <Share className="inline size-4 align-[-0.15em]" aria-label="Share" />;
const Dots = () => <MoreVertical className="inline size-4 align-[-0.15em]" aria-label="menu" />;
const DotsH = () => <MoreHorizontal className="inline size-4 align-[-0.15em]" aria-label="menu" />;

export type GuideTab = "ios-safari" | "ios-chrome" | "android-chrome" | "android-samsung" | "in-app";

export const GUIDES: Record<GuideTab, { tab: string; title: string; note?: ReactNode; steps: ReactNode[] }> = {
  "ios-safari": {
    tab: "iPhone · Safari",
    title: "iPhone or iPad - Safari",
    note: "Works on every iPhone, including older ones like the iPhone 7.",
    steps: [
      <>Open <B>ekatostore.com</B> in <B>Safari</B>.</>,
      <>Tap <ShareIcon /> <B>Share</B> - in the bar at the bottom on iPhone, top right on iPad.</>,
      <>Scroll down and tap <B>Add to Home Screen</B>.</>,
      <>Tap <B>Add</B>. Ekatostore appears on your home screen.</>,
    ],
  },
  "ios-chrome": {
    tab: "iPhone · Chrome",
    title: "iPhone - Chrome or Edge (iOS 16.4 or newer)",
    note: "Older iPhones (iOS 16.3 or earlier, e.g. iPhone 7 or 8): Chrome can't do this - use the Safari steps.",
    steps: [
      <>Open <B>ekatostore.com</B> in <B>Chrome</B>.</>,
      <>Tap <ShareIcon /> <B>Share</B> in the address bar (top right).</>,
      <>Tap <B>Add to Home Screen</B>.</>,
      <>Tap <B>Add</B>.</>,
    ],
  },
  "android-chrome": {
    tab: "Android · Chrome",
    title: "Android - Chrome",
    note: "Often Chrome offers “Install app” on its own - tap it if you see it.",
    steps: [
      <>Open <B>ekatostore.com</B> in <B>Chrome</B>.</>,
      <>Tap <Dots /> <B>menu</B> at the top right.</>,
      <>Tap <B>Install app</B> (or <B>Add to Home screen</B>).</>,
      <>Tap <B>Install</B> (or <B>Add</B>).</>,
    ],
  },
  "android-samsung": {
    tab: "Samsung Internet",
    title: "Samsung phones - Samsung Internet",
    steps: [
      <>Open <B>ekatostore.com</B> in <B>Samsung Internet</B>.</>,
      <>Tap the <B>menu</B> (☰) at the bottom right.</>,
      <>Tap <B>Add page to</B> → <B>Home screen</B>.</>,
      <>Tap <B>Add</B>.</>,
    ],
  },
  "in-app": {
    tab: "From WhatsApp",
    title: "Opened from WhatsApp, Instagram or Facebook?",
    note: "Their built-in browsers can’t install apps - open the page in your real browser first.",
    steps: [
      <>Tap the menu - <DotsH /> on iPhone, <Dots /> on Android (top right).</>,
      <>Choose <B>Open in Safari</B> (iPhone) or <B>Open in Chrome</B> / <B>Open in browser</B> (Android). No such option? Copy the link and paste it into the browser.</>,
      <>Follow the <B>Safari</B> (iPhone) or <B>Chrome</B> (Android) steps.</>,
    ],
  },
};

/** Older iPhone in Chrome: get to Safari, then install. */
export const OPEN_IN_SAFARI_STEPS: ReactNode[] = [
  <>Tap <B>Copy link</B> below.</>,
  <>Open <B>Safari</B> and paste it into the address bar.</>,
  <>Tap <ShareIcon /> <B>Share</B> in the bar at the bottom.</>,
  <>Scroll down and tap <B>Add to Home Screen</B>, then <B>Add</B>.</>,
];

/** Inside WhatsApp/Instagram: get to the real browser, then install (per platform). */
export function inAppSteps(ios: boolean): ReactNode[] {
  return ios
    ? [
        <>Tap <DotsH /> (or the compass) and choose <B>Open in Safari</B> - or tap <B>Copy link</B> below and paste it into Safari.</>,
        <>In Safari, tap <ShareIcon /> <B>Share</B> in the bar at the bottom.</>,
        <>Scroll down and tap <B>Add to Home Screen</B>, then <B>Add</B>.</>,
      ]
    : [
        <>Tap <Dots /> and choose <B>Open in Chrome</B> (or <B>Open in browser</B>) - or tap <B>Copy link</B> below and paste it into Chrome.</>,
        <>In Chrome, tap <Dots /> <B>menu</B> → <B>Install app</B> (or <B>Add to Home screen</B>).</>,
        <>Tap <B>Install</B>.</>,
      ];
}

export function StepList({ steps, className }: { steps: ReactNode[]; className?: string }) {
  return (
    <ol className={`flex flex-col gap-2 ${className ?? ""}`}>
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3 text-body text-secondary-text">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink font-bold text-caption text-surface" aria-hidden>
            {i + 1}
          </span>
          <span className="pt-0.5">{s}</span>
        </li>
      ))}
    </ol>
  );
}
