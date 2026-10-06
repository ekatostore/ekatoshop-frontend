"use client";

import { ArrowDown, ArrowLeft, ArrowUp } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

import { TypingBubble } from "@/components/chat/typing-bubble";
import { useOtherTyping, useTypingSignal } from "@/lib/chat/use-typing";
import { ghanaTime } from "@/features/shop/campaign-math";
import { cn } from "@/lib/cn";
import { autosize } from "@/lib/autosize";
import { pollEvery } from "@/lib/lite/lite";
import { useLite } from "@/lib/lite/lite-provider";

import { markTicketRead, sendMessage, signSupportUpload } from "../actions";
import { useAttachments } from "../attachments";
import type { TicketDetail } from "../server";
import { mergeMessages, normalizeMessage, withDays, type ChatAction, type ChatAttachment, type ChatMessage, type TicketStatus } from "../support-view";
import { AttachButton, AttachmentTray } from "./attachment-tray";

/** Where an action card's button goes. The frontend decides - never a URL from the message. */
function actionHref(a: ChatAction): string | null {
  if (a.type === "update_refund_destination" && a.refund_id) return `/account/refunds/${a.refund_id}/destination`;
  if (a.type === "view_refunds") return "/account/refunds";
  return null;
}

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

/**
 * Support thread (design: support thread). Polls every 4s while visible (30s
 * hidden) until live updates exist (H7); sends optimistically with a
 * client_id; sticks to the bottom unless you've scrolled up.
 */
export function Chat({ ticket, context, presence, serverNow }: { ticket: TicketDetail; context: string | null; presence: { label: string; online: boolean }; serverNow: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>(ticket.messages);
  const [status, setStatus] = useState<TicketStatus>(ticket.status);
  const [draft, setDraft] = useState("");
  const [unseen, setUnseen] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const { lite } = useLite();                 // data saver: check for new messages less often
  // "Typing..." both ways (WhatsApp-style).
  const typingUrl = `/api/v1/shop/support/${encodeURIComponent(ticket.id)}/typing/`;
  const typing = useTypingSignal(typingUrl);
  const other = useOtherTyping(typingUrl);
  const atBottom = useRef(true);
  // Messages created after the server rendered this page are "new" and animate in.
  const since = useRef(Date.parse(serverNow));
  const lastCount = useRef(ticket.messages.length);
  const input = useRef<HTMLTextAreaElement>(null);
  // Fit the box to its text on every change - typing, pasting, and back to one line after sending.
  useLayoutEffect(() => autosize(input.current, 132), [draft]);
  const attach = useAttachments(signSupportUpload);

  const poll = useCallback(async () => {
    try {
      const r = await fetch(`/api/v1/shop/support/${encodeURIComponent(ticket.id)}/`, { cache: "no-store", headers: { Accept: "application/json", "x-passive-request": "1" } });
      if (!r.ok) return;
      const d = (await r.json()) as { status?: TicketStatus; messages?: Array<Parameters<typeof normalizeMessage>[0]> };
      setMessages((cur) => mergeMessages(cur, (d.messages ?? []).map(normalizeMessage)));
      if (d.status) setStatus(d.status);
    } catch {
      /* offline - the next tick tries again */
    }
  }, [ticket.id]);

  useEffect(() => {
    let stop = false;
    let timer = 0;
    const tick = async () => {
      if (document.visibilityState === "visible") await poll();
      if (!stop) timer = window.setTimeout(tick, document.visibilityState === "visible" ? pollEvery(4000, lite) : 30000);
    };
    timer = window.setTimeout(tick, pollEvery(4000, lite));
    const onVisible = () => document.visibilityState === "visible" && void poll();
    document.addEventListener("visibilitychange", onVisible);
    void markTicketRead(ticket.id);
    return () => {
      stop = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll, ticket.id, lite]);

  // Start at the newest message.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  // New messages: follow if you're at the bottom (or it's yours); otherwise count them.
  useEffect(() => {
    const added = messages.length - lastCount.current;
    lastCount.current = messages.length;
    if (added <= 0) return;
    const mine = messages[messages.length - 1]?.author_type === "customer";
    const el = scroller.current;
    if (el && (atBottom.current || mine)) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    else setUnseen((n) => n + added);
    if (!mine && document.visibilityState === "visible") void markTicketRead(ticket.id);
  }, [messages, ticket.id]);


  // Show the bubble when it appears - only if you're already near the bottom (don't yank you from older messages).
  useEffect(() => {
    const el = scroller.current;
    if (other.typing && el && el.scrollHeight - el.scrollTop - el.clientHeight < 120) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [other.typing]);

  async function send(body: string, clientId = newId(), attachments: ChatAttachment[] = []) {
    typing.stop();
    const text = body.trim();
    if (!text && !attachments.length) return;
    const temp: ChatMessage = { id: `tmp-${clientId}`, kind: "text", author_type: "customer", body: text, created_at: new Date().toISOString(), client_id: clientId, pending: true, attachments };
    setMessages((m) => [...m.filter((x) => x.client_id !== clientId), temp]);
    const r = await sendMessage(ticket.id, text, clientId, attachments);
    if (!r.ok) {
      setMessages((m) => m.map((x) => (x.client_id === clientId ? { ...x, pending: false, failed: true } : x)));
      return;
    }
    if (status === "resolved") setStatus("open");
    void poll();
  }

  function submit() {
    if (attach.uploading) return attach.setNotice("Wait a moment - your attachments are still uploading.");
    const files = attach.ready;
    const text = draft;
    if (!text.trim() && !files.length) return;
    setDraft("");
    attach.clear();
    input.current?.focus();
    void send(text, undefined, files);
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  const now = new Date(serverNow);
  const items = withDays(messages, now);

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-background-mobile lg:static lg:z-auto lg:mx-auto lg:h-[calc(100dvh-9.5rem)] lg:max-w-3xl lg:overflow-hidden lg:rounded-card lg:border lg:border-border-card">
      <header className="border-border-hairline border-b bg-surface pt-safe">
        <div className="flex h-14 items-center gap-1 px-2">
          <Link href="/support" aria-label="Back to help" className="grid size-10 shrink-0 place-items-center rounded-btn text-ink hover:bg-background-modal">
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate font-bold text-title text-ink">{ticket.subject}</h1>
            <p className={cn("flex items-center gap-1.5 truncate font-mono text-caption", presence.online ? "text-signal-good" : "text-secondary-text")}>
              {presence.online ? <span aria-hidden className="size-1.5 rounded-full bg-signal-good" /> : null}
              {presence.label}
            </p>
          </div>
        </div>
      </header>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          if (atBottom.current && unseen) setUnseen(0);
        }}
        className="relative flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6"
        aria-live="polite"
        aria-relevant="additions"
      >
        {context ? <p className="mb-4 rounded-card bg-background-modal px-4 py-2.5 text-center text-body text-secondary-text">{context}</p> : null}
        <ol className="flex flex-col gap-3">
          {items.map((it) => {
            if (it.type === "day") {
              return (
                <li key={it.key} className="py-1 text-center font-mono text-caption text-muted">
                  {it.label}
                </li>
              );
            }
            const m = it.m;
            // Yours animate while sending; the confirmed copy swaps in quietly. Theirs animate if new.
            const fresh = m.pending === true || (m.author_type !== "customer" && Date.parse(m.created_at) > since.current);
            return <Bubble key={it.key} m={m} fresh={fresh} onRetry={() => void send(m.body, m.client_id ?? undefined, m.attachments ?? [])} />;
          })}
          {other.typing ? <TypingBubble name={other.name || "Support"} /> : null}
        </ol>
      </div>

      {unseen > 0 ? (
        <div className="pointer-events-none relative">
          <button
            type="button"
            onClick={() => {
              scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
              setUnseen(0);
            }}
            className="eka-pop pointer-events-auto absolute -top-12 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-nav px-3.5 py-2 font-semibold text-body text-on-solid shadow-modal"
          >
            <ArrowDown className="size-4" aria-hidden /> {unseen} new {unseen === 1 ? "message" : "messages"}
          </button>
        </div>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="border-border-hairline border-t bg-surface px-3 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:px-4"
      >
        {status === "resolved" ? <p className="mb-2 px-1 text-caption text-secondary-text">This conversation is resolved. Sending a message reopens it.</p> : null}
        <AttachmentTray files={attach.files} onRemove={attach.remove} className="mb-2.5 px-1" />
        {attach.notice ? (
          <p role="status" className="mb-2 px-1 text-caption text-danger">
            {attach.notice}
          </p>
        ) : null}
        <div className="flex items-end gap-2.5">
          <AttachButton onFiles={attach.add} disabled={attach.full} className="size-12" />
          <label className="min-w-0 flex-1">
            <span className="sr-only">Message</span>
            <textarea
              ref={input}
              rows={1}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                typing.onDraft(e.target.value);
              }}
              onKeyDown={onKey}
              placeholder="Write a message…"
              maxLength={4000}
              className="block max-h-[132px] min-h-12 w-full resize-none rounded-[1.5rem] border border-border bg-surface px-4 py-3 text-input-mobile text-ink leading-6 outline-none transition-shadow placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/15 lg:text-body-lg"
            />
          </label>
          <button type="submit" data-needs-network disabled={(!draft.trim() && !attach.ready.length) || attach.uploading} aria-label="Send message" className="grid size-12 shrink-0 place-items-center rounded-full bg-nav text-on-solid transition-[transform,opacity] duration-150 active:scale-90 disabled:opacity-40">
            <ArrowUp className="size-5" aria-hidden />
          </button>
        </div>
      </form>
    </div>
  );
}

function Bubble({ m, fresh, onRetry }: { m: ChatMessage; fresh: boolean; onRetry: () => void }) {
  const enter = fresh ? "eka-bubble" : undefined;
  if (m.kind === "event") {
    return (
      <li className={cn("mr-auto max-w-[88%] rounded-card bg-callout-success px-3.5 py-2.5 font-medium text-body text-callout-success-fg", fresh && "eka-pop")}>
        {m.body}
      </li>
    );
  }
  if (m.kind === "action" && m.action) {
    const href = actionHref(m.action);
    return (
      <li className={cn("mr-auto w-full max-w-[88%] origin-bottom-left rounded-card border border-accent/30 bg-surface p-4", enter)}>
        <p className="font-bold text-body-lg text-ink">{m.action.title}</p>
        {m.action.body ? <p className="mt-1 text-body text-secondary-text">{m.action.body}</p> : null}
        {href ? (
          <Link href={href} className="mt-3 flex h-11 items-center justify-center rounded-btn bg-accent font-bold text-body-lg text-accent-foreground transition-transform active:scale-[0.98]">
            {m.action.cta}
          </Link>
        ) : null}
      </li>
    );
  }
  const mine = m.author_type === "customer";
  return (
    <li
      className={cn(
        "max-w-[82%] whitespace-pre-wrap break-words rounded-card px-4 py-3 text-body-lg",
        mine ? "ml-auto origin-bottom-right rounded-br-md bg-nav text-on-solid" : "mr-auto origin-bottom-left rounded-bl-md border border-border-card bg-surface text-ink",
        m.pending && "opacity-80",
        enter,
      )}
    >
      {!mine && m.author_name ? <span className="mb-0.5 block font-semibold text-caption text-secondary-text">{m.author_name}</span> : null}
      {m.body || null}
      {m.attachments?.length ? (
        <span className={cn("mt-2 flex flex-wrap gap-1.5", mine && "justify-end")}>
          {m.attachments.map((a) => (
            <a key={a.url} href={a.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-box border border-border-card bg-surface">
              {a.content_type.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element -- Cloudinary URL
                <img src={a.url} alt={a.name} className="h-28 w-36 object-cover" />
              ) : (
                <span className="block px-3 py-2 text-caption text-ink">{a.name}</span>
              )}
            </a>
          ))}
        </span>
      ) : null}
      {m.failed ? (
        <button type="button" onClick={onRetry} className="mt-1.5 block w-full text-right font-semibold text-caption text-nav-danger underline underline-offset-2">
          Not sent · Retry
        </button>
      ) : (
        <span className={cn("mt-1.5 block text-right font-mono text-caption", mine ? "text-nav-fg" : "text-muted")}>{m.pending ? "Sending…" : ghanaTime(m.created_at)}</span>
      )}
    </li>
  );
}
