"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { Button, Callout, Dialog, Spinner } from "@/components/ui";
import { env } from "@/env";

import type { ActionResult } from "../types";
import { runWithChallenge, type ChallengeRequest } from "./core";
import { loadTurnstile } from "./load-script";

type WithChallenge = <T>(run: (challengeToken?: string) => Promise<ActionResult<T>>) => Promise<ActionResult<T>>;

const ChallengeContext = createContext<WithChallenge | null>(null);

/**
 * Wrap any action that sends a code:
 *
 *   const withChallenge = useChallenge();
 *   const res = await withChallenge((token) => requestCustomerOtp(phone, token));
 *
 * Without a provider (or when the backend never asks) it just runs the action.
 */
export function useChallenge(): WithChallenge {
  const ctx = useContext(ChallengeContext);
  return ctx ?? ((run) => run());
}

type Pending = ChallengeRequest & { resolve: (token: string | null) => void };

export function ChallengeProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);

  const obtainToken = useCallback(
    (request: ChallengeRequest) => new Promise<string | null>((resolve) => setPending({ ...request, resolve })),
    [],
  );

  const withChallenge = useCallback<WithChallenge>(
    (run) => runWithChallenge(run, obtainToken, { fallbackSiteKey: env.NEXT_PUBLIC_TURNSTILE_SITE_KEY }),
    [obtainToken],
  );

  const finish = useCallback((token: string | null) => {
    setPending((current) => {
      current?.resolve(token);
      return null;
    });
  }, []);

  return (
    <ChallengeContext.Provider value={withChallenge}>
      {children}
      <ChallengeDialog pending={pending} onToken={(t) => finish(t)} onCancel={() => finish(null)} />
    </ChallengeContext.Provider>
  );
}

function ChallengeDialog({
  pending,
  onToken,
  onCancel,
}: {
  pending: Pending | null;
  onToken: (token: string) => void;
  onCancel: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  /** Cloudflare's error code; 110xxx means the widget itself is misconfigured. */
  const [errorCode, setErrorCode] = useState<string | null>(null);

  useEffect(() => {
    if (!pending) return;
    let widgetId: string | undefined;
    let cancelled = false;
    setStatus("loading");
    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !containerRef.current) return;
        widgetId = turnstile.render(containerRef.current, {
          sitekey: pending.siteKey,
          appearance: "interaction-only",
          theme: "auto",
          language: "auto",
          callback: (token) => onToken(token),
          "error-callback": (code) => {
            setErrorCode(code ?? null);
            setStatus("error");
            if (isConfigError(code)) {
              // Retrying can't fix these; tell whoever is looking at the console exactly why.
              console.error(
                `[Turnstile] error ${code}: the widget is misconfigured for ${window.location.hostname}. ` +
                  "110200 = this hostname isn't allowed: add it under Hostname Management for the widget in the " +
                  "Cloudflare dashboard (or use Cloudflare's test keys in development). 110100 = invalid site key.",
              );
            }
            return true; // handled: let Turnstile keep retrying quietly
          },
          "expired-callback": () => {
            if (widgetId) turnstile.reset(widgetId);
          },
          "timeout-callback": () => {
            if (widgetId) turnstile.reset(widgetId);
          },
        });
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
      if (widgetId) window.turnstile?.remove(widgetId);
    };
    // A new request (new siteKey / retry) re-renders a fresh widget.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  return (
    <Dialog
      open={!!pending}
      onClose={onCancel}
      variant="sheet"
      title="Quick security check"
      description="This stops bots from sending texts to your number."
      footer={
        <Button intent="ghost" onClick={onCancel}>
          Cancel
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        {pending?.failed ? (
          <Callout tone="warn">That check didn’t go through. Please try again.</Callout>
        ) : null}
        {status === "error" ? (
          <Callout tone="error">
            {isConfigError(errorCode)
              ? "The security check isn’t available on this site right now, so we can’t send a code. Please try again later or contact support."
              : "The check couldn’t load. Check your connection, then close this and try again."}
          </Callout>
        ) : null}
        {status === "loading" ? (
          <p className="flex items-center gap-2 text-body text-secondary-text">
            <Spinner /> Checking your connection…
          </p>
        ) : null}
        {/* Turnstile renders here; with interaction-only it stays invisible unless a tap is needed. */}
        <div ref={containerRef} className="min-h-[65px]" />
      </div>
    </Dialog>
  );
}

/** Turnstile's 110xxx codes are configuration problems (bad site key, hostname not allowed) - never fixed by retrying. */
function isConfigError(code: string | null | undefined): boolean {
  return Boolean(code && code.startsWith("110"));
}
