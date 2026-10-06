import { WifiOff } from "lucide-react";

export const metadata = { title: "You’re offline", robots: { index: false, follow: false } };
export const dynamic = "force-static";

/** Shown by the service worker when a page can't load without a connection. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-background-modal text-secondary-text">
        <WifiOff className="size-6" aria-hidden />
      </span>
      <h1 className="font-bold text-ink text-title">You’re offline</h1>
      <p className="text-body text-secondary-text">Check your data or Wi-Fi, then try again. Your orders and payments are safe.</p>
      {/* A full page load on purpose: <Link> fetches in the background, which fails silently while
          offline. Back online -> the home page; still offline -> the service worker shows this page again. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="mt-2 inline-flex h-11 items-center rounded-btn bg-primary px-5 font-semibold text-body text-primary-foreground">Try again</a>
    </main>
  );
}
