import Link from "next/link";

import { PathAwareNotFound } from "@/components/not-found/path-aware-not-found";
import { Wordmark } from "@/features/home/components/logo";

export const metadata = { title: "Page not found", robots: { index: false, follow: true } };

/**
 * Any address that doesn't exist. Has no shop or Ops layout around it, so it
 * brings its own slim header and footer. Staff addresses (/ops/...) get Ops links.
 */
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-background-modal">
      <header className="border-border-card border-b bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-desktop-frame items-center justify-between gap-4 px-4 lg:px-6">
          <Link href="/" aria-label="Ekatostore home" className="text-ink">
            <Wordmark className="text-[1.0625rem]" />
          </Link>
          <Link href="/live" className="font-semibold text-accent text-body hover:underline">
            Browse group buys
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-desktop-frame flex-1 px-4 py-6 lg:px-6">
        <PathAwareNotFound />
      </main>
      <footer className="border-border-card border-t px-4 py-5 text-center text-caption text-muted">
        © {new Date().getFullYear()} Ekatostore ·{" "}
        <Link href="/support" className="hover:text-ink hover:underline">Help & support</Link>
      </footer>
    </div>
  );
}
