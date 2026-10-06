"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { pollEvery } from "@/lib/lite/lite";
import { useLite } from "@/lib/lite/lite-provider";

/**
 * "Typing..." in support chats (WhatsApp-style), both sides. The backend keeps
 * each side's state for a few seconds (apps/engagement/typing.py): we refresh it
 * while the person types and clear it when the box is emptied or a message is
 * sent, so it fades by itself if a tab closes mid-sentence.
 */
const SEND_EVERY_MS = 3000;
const CHECK_EVERY_MS = 2000;

/** Tell the other side you're typing. Call onDraft(text) on every change and stop() when sending. */
export function useTypingSignal(url: string) {
  const lastSent = useRef(0);
  const active = useRef(false);

  const post = useCallback(
    (typing: boolean) => {
      // Real activity (not marked passive). keepalive: a "stopped" still goes out if the page is closing.
      void fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ typing }),
        keepalive: true,
      }).catch(() => undefined);
    },
    [url],
  );

  const stop = useCallback(() => {
    if (!active.current) return;
    active.current = false;
    lastSent.current = 0;
    post(false);
  }, [post]);

  const onDraft = useCallback(
    (text: string) => {
      if (!text.trim()) return stop();
      const now = Date.now();
      if (!active.current || now - lastSent.current >= SEND_EVERY_MS) {
        active.current = true;
        lastSent.current = now;
        post(true);
      }
    },
    [post, stop],
  );

  useEffect(() => stop, [stop]); // leaving the chat
  return { onDraft, stop };
}

export interface OtherTyping {
  typing: boolean;
  name: string | null;
}

/** Is the other side typing? Checked every 2 s while the chat is on screen (a background check - doesn't keep the session alive). */
export function useOtherTyping(url: string, enabled = true): OtherTyping {
  const [state, setState] = useState<OtherTyping>({ typing: false, name: null });
  const { lite } = useLite();                    // data saver: check less often (Ops: always off)

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let timer = 0;
    const tick = async () => {
      if (document.visibilityState === "visible") {
        try {
          const r = await fetch(url, { cache: "no-store", headers: { Accept: "application/json", "x-passive-request": "1" } });
          if (r.ok && !stopped) {
            const d = (await r.json()) as Partial<OtherTyping>;
            setState({ typing: Boolean(d.typing), name: d.name ?? null });
          }
        } catch {
          /* offline - try again next tick */
        }
      }
      if (!stopped) timer = window.setTimeout(tick, pollEvery(CHECK_EVERY_MS, lite));
    };
    void tick();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [url, enabled, lite]);

  return state;
}
