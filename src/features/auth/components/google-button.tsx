"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { buttonVariants } from "@/components/ui/variants";
import { cn } from "@/lib/cn";

import { googleSignIn } from "../actions";
import { GOOGLE_TICKET_KEY } from "../flow";

/** One Google initialize() per page (see the effect below). */
let initializedFor: string | null = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Google's credential response shape
let activeCredentialHandler: ((response: any) => void) | null = null;

/**
 * "Continue with Google" via Google Identity Services, popup mode - no
 * redirect URI needed; the page's origin must be in the OAuth client's
 * "Authorised JavaScript origins". Google's own button is rendered, invisible,
 * over a button styled like the rest of the auth pages (see the markup below).
 *
 * Google hands back an ID token; the backend either signs the buyer in (a
 * linked account) or asks for a phone first (`needs_phone`), which continues
 * at /google/phone. If the script can't load, the button just doesn't show.
 */

interface GoogleId {
  initialize(config: Record<string, unknown>): void;
  renderButton(el: HTMLElement, options: Record<string, unknown>): void;
}
declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } };
  }
}

let scriptPromise: Promise<GoogleId> | null = null;
function loadGis(): Promise<GoogleId> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  scriptPromise ??= new Promise<GoogleId>((resolve, reject) => {
    const el = document.createElement("script");
    el.src = "https://accounts.google.com/gsi/client";
    el.async = true;
    el.defer = true;
    el.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error("gis")));
    el.onerror = () => {
      scriptPromise = null;
      reject(new Error("gis"));
    };
    document.head.append(el);
  });
  return scriptPromise;
}

export function GoogleButton({ clientId, next, context }: { clientId: string; next: string; context: "signin" | "signup" }) {
  const router = useRouter();
  const holder = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | null = null;

    function onCredential(response: { credential?: string }) {
      if (!response.credential) return;
      setError(null);
      const token = response.credential;
      startTransition(async () => {
        const res = await googleSignIn(token);
        if (!res.ok) {
          setError(res.error.detail || "Google sign-in didn’t work. Try again, or continue with your phone.");
          return;
        }
        if (res.data.kind === "signed_in") {
          router.replace(next);
          return;
        }
        try {
          window.sessionStorage.setItem(
            GOOGLE_TICKET_KEY,
            JSON.stringify({ ticket: res.data.ticket, fullName: res.data.fullName, email: res.data.email, at: Date.now() }),
          );
        } catch {
          setError("Your browser blocked a step Google sign-in needs. Continue with your phone instead.");
          return;
        }
        router.push(next === "/" ? "/google/phone" : `/google/phone?next=${encodeURIComponent(next)}`);
      });
    }

    loadGis()
      .then((gis) => {
        if (cancelled || !holder.current) return;
        // Google allows one initialize() per page: do it once, and send each response to
        // whichever button is on screen now (two buttons, or a re-render, used to call it again).
        activeCredentialHandler = onCredential;
        if (initializedFor !== clientId) {
          gis.initialize({ client_id: clientId, callback: (r: unknown) => activeCredentialHandler?.(r as never), ux_mode: "popup", context, itp_support: true });
          initializedFor = clientId;
        }
        let lastWidth = 0;
        const render = () => {
          const el = holder.current;
          if (!el) return;
          // Google's button is 200–400px wide; match the column.
          const width = Math.max(200, Math.min(400, Math.floor(el.getBoundingClientRect().width)));
          if (Math.abs(width - lastWidth) < 8) return;
          lastWidth = width;
          el.replaceChildren();
          gis.renderButton(el, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "rectangular", logo_alignment: "center", width });
        };
        render();
        observer = new ResizeObserver(render);
        observer.observe(holder.current);
        setState("ready");
      })
      .catch(() => !cancelled && setState("failed"));

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
    // `next` and `router` are stable for the life of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId, context]);

  if (state === "failed") return null;

  return (
    <div className="flex flex-col items-center gap-2">
      {/*
        Our button, styled like the other auth buttons, with Google's real
        button stretched invisibly over it: every click and key press still
        goes to Google (same popup, same security), while it looks like the
        rest of the page. Google's branding guidelines allow a custom button
        that uses their "G" logo and "Continue with Google" wording.
      */}
      <div className="group relative w-full" aria-busy={pending || state === "loading"}>
        <div
          aria-hidden
          className={cn(
            buttonVariants({ intent: "ghost", size: "mobile", block: true }),
            "pointer-events-none gap-2.5 lg:h-11",
            "group-hover:bg-background-modal group-focus-within:ring-2 group-focus-within:ring-accent group-focus-within:ring-offset-2 group-focus-within:ring-offset-surface",
            (state === "loading" || pending) && "opacity-60",
          )}
        >
          {pending ? <Loader2 className="size-[18px] animate-spin" /> : <GoogleG className="size-[18px]" />}
          {pending ? "Signing you in…" : "Continue with Google"}
        </div>
        <div
          ref={holder}
          className={cn(
            // Google's "large" button is 40px tall: scale it to cover ours exactly (48px phones, 44px desktop).
            "absolute inset-0 flex origin-center scale-y-[1.2] items-center justify-center overflow-hidden opacity-[0.011] lg:scale-y-[1.1]",
            (pending || state === "loading") && "pointer-events-none",
          )}
        />
      </div>
      {error ? (
        <p role="alert" className="text-center text-body text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Google's "G" in its brand colours (required by Google's branding guidelines - the one place brand hex is allowed). */
function GoogleG({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
