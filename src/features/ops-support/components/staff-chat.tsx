"use client";

import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FileText,
  Loader2,
  Paperclip,
  UserCheck,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { toast } from "sonner";

import { Button, Dialog, Pill, Textarea } from "@/components/ui";
import { ghanaTime } from "@/features/shop/campaign-math";
import {
  mergeMessages,
  normalizeMessage,
  withDays,
  type ChatAttachment,
  type ChatMessage,
} from "@/features/support/support-view";
import { uploadFailureReason, uploadToCloudinary } from "@/features/uploads/cloudinary";
import { signUpload } from "@/features/uploads/sign";
import { cn } from "@/lib/cn";

import { assignThread, markThreadRead, resolveThread, staffReply } from "../actions";
import type { ThreadStatus } from "../inbox";

const STATUS: Record<ThreadStatus, { label: string; tone: "info" | "warn" | "good" }> = {
  open: { label: "Open", tone: "info" },
  pending: { label: "Waiting for customer", tone: "warn" },
  resolved: { label: "Resolved", tone: "good" },
};
const MAX_FILES = 5;
const MAX_BYTES = 10 * 1024 * 1024;
const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

type Pending = {
  key: string;
  name: string;
  state: "uploading" | "done" | "failed";
  file?: ChatAttachment;
};

interface Props {
  threadId: string;
  subject: string;
  initialStatus: ThreadStatus;
  initialMessages: ChatMessage[];
  /** undefined: the API has no assignment yet. */
  assignee: { id: string; name: string } | null | undefined;
  meId: string;
  refund: { id: string; code: string | null; amount: string | null } | null;
  canReply: boolean;
  serverNow: string;
}

/**
 * Staff conversation (engagement/support/{id}). Customer on the left, staff on
 * the right, grey chips for events, cards for action messages. Polls every 4s
 * while visible; replies are optimistic with a client_id.
 */
export function StaffChat({
  threadId,
  subject,
  initialStatus,
  initialMessages,
  assignee: initialAssignee,
  meId,
  refund,
  canReply,
  serverNow,
}: Props) {
  const [messages, setMessages] = useState(initialMessages);
  const [status, setStatus] = useState<ThreadStatus>(initialStatus);
  const [assignee, setAssignee] = useState(initialAssignee);
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<Pending[]>([]);
  const [unseen, setUnseen] = useState(0);
  const [cardOpen, setCardOpen] = useState(false);
  const [busy, setBusy] = useState<null | "resolve" | "assign">(null);
  const scroller = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const count = useRef(initialMessages.length);
  const since = useRef(Date.parse(serverNow));
  const fileInput = useRef<HTMLInputElement>(null);

  const poll = useCallback(async () => {
    try {
      const r = await fetch(`/api/v1/engagement/support/${encodeURIComponent(threadId)}/`, {
        cache: "no-store",
        headers: { Accept: "application/json", "x-passive-request": "1" },
      });
      if (!r.ok) return;
      const d = (await r.json()) as {
        status?: ThreadStatus;
        messages?: Array<Parameters<typeof normalizeMessage>[0]>;
        assigned_to?: { id: string; name?: string | null; full_name?: string | null } | null;
      };
      setMessages((cur) => mergeMessages(cur, (d.messages ?? []).map(normalizeMessage)));
      if (d.status) setStatus(d.status);
      if (d.assigned_to !== undefined)
        setAssignee(
          d.assigned_to
            ? {
                id: d.assigned_to.id,
                name: d.assigned_to.name ?? d.assigned_to.full_name ?? "Someone",
              }
            : null,
        );
    } catch {
      /* offline - next tick */
    }
  }, [threadId]);

  useEffect(() => {
    let stop = false;
    let timer = 0;
    const tick = async () => {
      if (document.visibilityState === "visible") await poll();
      if (!stop)
        timer = window.setTimeout(tick, document.visibilityState === "visible" ? 4000 : 30000);
    };
    timer = window.setTimeout(tick, 4000);
    const onVisible = () => document.visibilityState === "visible" && void poll();
    document.addEventListener("visibilitychange", onVisible);
    void markThreadRead(threadId);
    return () => {
      stop = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll, threadId]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    const added = messages.length - count.current;
    count.current = messages.length;
    if (added <= 0) return;
    const last = messages[messages.length - 1];
    const mine = last?.author_type === "staff";
    const el = scroller.current;
    if (el && (atBottom.current || mine)) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    else setUnseen((n) => n + added);
    if (last?.author_type === "customer" && document.visibilityState === "visible")
      void markThreadRead(threadId);
  }, [messages, threadId]);

  async function send(
    input: {
      body: string;
      kind?: "text" | "action";
      action?: ChatMessage["action"];
      attachments?: ChatAttachment[];
    },
    clientId = newId(),
  ) {
    const temp: ChatMessage = {
      id: `tmp-${clientId}`,
      kind: input.kind ?? "text",
      author_type: "staff",
      body: input.body,
      created_at: new Date().toISOString(),
      action: input.action ?? null,
      attachments: input.attachments ?? [],
      client_id: clientId,
      pending: true,
    };
    setMessages((m) => [...m.filter((x) => x.client_id !== clientId), temp]);
    const r = await staffReply(threadId, {
      body: input.body,
      kind: input.kind,
      action: input.action ?? undefined,
      attachments: input.attachments,
      clientId,
    });
    if (!r.ok) {
      setMessages((m) =>
        m.map((x) => (x.client_id === clientId ? { ...x, pending: false, failed: true } : x)),
      );
      toast.error(r.error.detail);
      return false;
    }
    setStatus("pending");
    void poll();
    return true;
  }

  function submit() {
    const ready = files
      .filter((f) => f.state === "done" && f.file)
      .map((f) => f.file as ChatAttachment);
    if (!draft.trim() && !ready.length) return;
    if (files.some((f) => f.state === "uploading"))
      return toast.message("Wait for the attachments to finish uploading.");
    void send({ body: draft.trim(), attachments: ready });
    setDraft("");
    setFiles([]);
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  async function addFiles(list: FileList | null) {
    if (!list) return;
    const picked = Array.from(list).slice(0, MAX_FILES - files.length);
    for (const file of picked) {
      const key = newId();
      if (file.size > MAX_BYTES) {
        toast.error(`${file.name} is over 10 MB.`);
        continue;
      }
      if (!/^image\/|^application\/pdf$/.test(file.type)) {
        toast.error(`${file.name}: attach images or PDFs.`);
        continue;
      }
      setFiles((f) => [...f, { key, name: file.name, state: "uploading" }]);
      const sig = await signUpload("misc");
      if (!sig.ok) {
        setFiles((f) => f.map((x) => (x.key === key ? { ...x, state: "failed" } : x)));
        toast.error(
          sig.error.code === "storage_unconfigured"
            ? "File uploads aren’t set up on this server yet."
            : sig.error.detail,
        );
        continue;
      }
      try {
        const url = await uploadToCloudinary(file, sig.data);
        setFiles((f) =>
          f.map((x) =>
            x.key === key
              ? {
                  ...x,
                  state: "done",
                  file: { url, name: file.name, content_type: file.type, size: file.size },
                }
              : x,
          ),
        );
      } catch (e) {
        setFiles((f) => f.map((x) => (x.key === key ? { ...x, state: "failed" } : x)));
        toast.error(`${file.name} didn’t upload. ${uploadFailureReason(e)}`);
      }
    }
    if (fileInput.current) fileInput.current.value = "";
  }

  const items = withDays(messages, new Date(serverNow));
  const pill = STATUS[status];
  const amount = refund?.amount
    ? `₵${Number(refund.amount).toLocaleString("en-GH")}`
    : "your refund";

  return (
    <div className="flex h-[calc(100dvh-11rem)] min-h-112 flex-col overflow-hidden rounded-card border border-border-card bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-border-hairline px-4 py-3">
        <h2 className="min-w-0 flex-1 truncate text-body-lg font-bold text-ink">{subject}</h2>
        <Pill tone={pill.tone}>{pill.label}</Pill>
        {assignee !== undefined ? (
          <Button
            intent="ghost"
            size="desktop"
            loading={busy === "assign"}
            onClick={async () => {
              setBusy("assign");
              const mine = assignee?.id === meId;
              const r = await assignThread(threadId, mine ? null : "me");
              setBusy(null);
              if (!r.ok) return toast.error(r.error.detail);
              setAssignee(mine ? null : { id: meId, name: "You" });
            }}
          >
            <UserCheck className="size-4" aria-hidden />
            {assignee?.id === meId
              ? "Unassign me"
              : assignee
                ? `Take over from ${assignee.name}`
                : "Assign to me"}
          </Button>
        ) : null}
        {canReply ? (
          <Button intent="ghost" size="desktop" onClick={() => setCardOpen(true)}>
            Send action card
          </Button>
        ) : null}
        {status !== "resolved" ? (
          <Button
            intent="success"
            size="desktop"
            loading={busy === "resolve"}
            onClick={async () => {
              setBusy("resolve");
              const r = await resolveThread(threadId);
              setBusy(null);
              if (!r.ok) return toast.error(r.error.detail);
              setStatus("resolved");
              toast.success("Conversation resolved.");
            }}
          >
            <CheckCircle2 className="size-4" aria-hidden /> Resolve
          </Button>
        ) : null}
      </div>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          if (atBottom.current && unseen) setUnseen(0);
        }}
        className="flex-1 overflow-y-auto overscroll-contain bg-background-desktop px-4 py-4"
        aria-live="polite"
        aria-relevant="additions"
      >
        <ol className="flex flex-col gap-3">
          {items.map((it) =>
            it.type === "day" ? (
              <li key={it.key} className="py-1 text-center font-mono text-caption text-muted">
                {it.label}
              </li>
            ) : (
              <StaffBubble
                key={it.key}
                m={it.m}
                fresh={
                  it.m.pending === true ||
                  (it.m.author_type !== "staff" && Date.parse(it.m.created_at) > since.current)
                }
                onRetry={() =>
                  void send(
                    {
                      body: it.m.body,
                      kind: it.m.kind === "action" ? "action" : "text",
                      action: it.m.action,
                      attachments: it.m.attachments,
                    },
                    it.m.client_id ?? undefined,
                  )
                }
              />
            ),
          )}
        </ol>
      </div>

      {unseen > 0 ? (
        <div className="pointer-events-none relative">
          <button
            type="button"
            onClick={() => {
              scroller.current?.scrollTo({
                top: scroller.current.scrollHeight,
                behavior: "smooth",
              });
              setUnseen(0);
            }}
            className="eka-pop pointer-events-auto absolute -top-12 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-nav px-3.5 py-2 text-body font-semibold text-on-solid shadow-modal"
          >
            <ArrowDown className="size-4" aria-hidden /> {unseen} new
          </button>
        </div>
      ) : null}

      {canReply ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="border-t border-border-hairline px-3 py-3"
        >
          {files.length ? (
            <ul className="mb-2 flex flex-wrap gap-1.5">
              {files.map((f) => (
                <li
                  key={f.key}
                  className={cn(
                    "eka-pop inline-flex max-w-56 items-center gap-1.5 rounded-full border px-2.5 py-1 text-caption",
                    f.state === "failed"
                      ? "border-danger/40 text-danger"
                      : "border-border text-ink",
                  )}
                >
                  {f.state === "uploading" ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                  ) : (
                    <FileText className="size-3.5" aria-hidden />
                  )}
                  <span className="truncate">{f.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${f.name}`}
                    onClick={() => setFiles((x) => x.filter((y) => y.key !== f.key))}
                    className="text-muted hover:text-ink"
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex items-end gap-2">
            <input
              ref={fileInput}
              type="file"
              multiple
              accept="image/*,application/pdf"
              className="sr-only"
              onChange={(e) => void addFiles(e.target.files)}
              tabIndex={-1}
              aria-hidden
            />
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={files.length >= MAX_FILES}
              aria-label="Attach files"
              className="grid size-10 shrink-0 place-items-center rounded-full text-secondary-text transition-colors hover:bg-background-modal hover:text-ink disabled:opacity-40"
            >
              <Paperclip className="size-4" aria-hidden />
            </button>
            <label className="min-w-0 flex-1">
              <span className="sr-only">Reply</span>
              <Textarea
                rows={1}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
                }}
                onKeyDown={onKey}
                maxLength={4000}
                placeholder={
                  status === "resolved"
                    ? "Reply to reopen…"
                    : "Reply to the customer…  (Enter to send, Shift+Enter for a new line)"
                }
                className="max-h-40 min-h-10 resize-none"
              />
            </label>
            <button
              type="submit"
              disabled={!draft.trim() && !files.some((f) => f.state === "done")}
              aria-label="Send reply"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-nav text-on-solid transition-[transform,opacity] duration-150 active:scale-90 disabled:opacity-40"
            >
              <ArrowUp className="size-4" aria-hidden />
            </button>
          </div>
        </form>
      ) : (
        <p className="border-t border-border-hairline px-4 py-3 text-caption text-secondary-text">
          You can read this conversation. Replying needs Messaging: create.
        </p>
      )}

      <ActionCardDialog
        open={cardOpen}
        onClose={() => setCardOpen(false)}
        refund={refund}
        amount={amount}
        onSend={async (card) => {
          const ok = await send({ body: card.title, kind: "action", action: card });
          if (ok) setCardOpen(false);
        }}
      />
    </div>
  );
}

function StaffBubble({
  m,
  fresh,
  onRetry,
}: {
  m: ChatMessage;
  fresh: boolean;
  onRetry: () => void;
}) {
  if (m.kind === "event") {
    return (
      <li
        className={cn(
          "mx-auto max-w-[80%] rounded-full bg-background-modal px-3.5 py-1.5 text-center text-caption text-secondary-text",
          fresh && "eka-pop",
        )}
      >
        {m.body}
      </li>
    );
  }
  const staff = m.author_type === "staff";
  const time = m.failed ? null : m.pending ? "Sending…" : ghanaTime(m.created_at);
  return (
    <li
      className={cn(
        "flex max-w-[78%] flex-col gap-1",
        staff ? "ml-auto items-end" : "mr-auto items-start",
        fresh && "eka-bubble",
        staff ? "origin-bottom-right" : "origin-bottom-left",
        m.pending && "opacity-80",
      )}
    >
      {m.kind === "action" && m.action ? (
        <div className="w-72 max-w-full rounded-card border border-accent/30 bg-surface p-4">
          <p className="font-mono text-caption tracking-[0.08em] text-accent uppercase">
            Action card
          </p>
          <p className="mt-1 text-body-lg font-bold text-ink">{m.action.title}</p>
          {m.action.body ? (
            <p className="mt-1 text-body text-secondary-text">{m.action.body}</p>
          ) : null}
          <span className="mt-3 flex h-10 items-center justify-center rounded-btn bg-accent text-body font-bold text-accent-foreground">
            {m.action.cta}
          </span>
        </div>
      ) : m.body ? (
        <div
          className={cn(
            "rounded-card px-3.5 py-2.5 text-body-lg wrap-break-word whitespace-pre-wrap",
            staff
              ? "rounded-br-md bg-nav text-on-solid"
              : "rounded-bl-md border border-border-card bg-surface text-ink",
          )}
        >
          {!staff && m.author_name ? (
            <span className="mb-0.5 block text-caption font-semibold text-secondary-text">
              {m.author_name}
            </span>
          ) : null}
          {m.body}
        </div>
      ) : null}
      {m.attachments?.length ? (
        <ul className={cn("flex flex-wrap gap-1.5", staff && "justify-end")}>
          {m.attachments.map((a) => (
            <li key={a.url}>
              <a
                href={a.url}
                target="_blank"
                rel="noreferrer"
                className="group block overflow-hidden rounded-box border border-border-card bg-surface"
              >
                {a.content_type.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element -- Cloudinary URL
                  <img
                    src={a.url}
                    alt={a.name}
                    className="h-24 w-32 object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                ) : (
                  <span className="flex items-center gap-1.5 px-3 py-2 text-caption text-ink">
                    <FileText className="size-4" aria-hidden /> {a.name}
                  </span>
                )}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {m.failed ? (
        <button
          type="button"
          onClick={onRetry}
          className="text-caption font-semibold text-danger underline underline-offset-2"
        >
          Not sent · Retry
        </button>
      ) : (
        <span className="font-mono text-caption text-muted">
          {staff && m.author_name ? `${m.author_name} · ` : ""}
          {time}
        </span>
      )}
    </li>
  );
}

const PRESETS = (refund: Props["refund"], amount: string) => [
  ...(refund
    ? [
        {
          key: "destination",
          label: "Update your payout number",
          card: {
            type: "update_refund_destination",
            refund_id: refund.id,
            title: "Update your payout number",
            body: `Confirm a MoMo number we can send ${amount} to. We’ll check the name and retry.`,
            cta: "Open secure form",
          },
        },
      ]
    : []),
  {
    key: "refunds",
    label: "See your refunds",
    card: {
      type: "view_refunds",
      refund_id: null,
      title: "Check your refunds",
      body: "See where each refund is and what’s needed.",
      cta: "View refunds",
    },
  },
];

function ActionCardDialog({
  open,
  onClose,
  refund,
  amount,
  onSend,
}: {
  open: boolean;
  onClose: () => void;
  refund: Props["refund"];
  amount: string;
  onSend: (card: NonNullable<ChatMessage["action"]>) => Promise<void>;
}) {
  const presets = PRESETS(refund, amount);
  const [key, setKey] = useState(presets[0]?.key ?? "refunds");
  const preset = presets.find((p) => p.key === key) ?? presets[0];
  const [body, setBody] = useState(preset?.card.body ?? "");
  const [sending, setSending] = useState(false);
  useEffect(() => setBody(preset?.card.body ?? ""), [preset?.card.body]);
  if (!preset) return null;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Send an action card"
      description="The customer sees a card with a button that opens the right screen in their app."
      footer={
        <>
          <Button intent="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={sending}
            onClick={async () => {
              setSending(true);
              await onSend({ ...preset.card, body });
              setSending(false);
            }}
          >
            Send card
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div role="radiogroup" className="flex flex-col gap-2">
          {presets.map((p) => (
            <button
              key={p.key}
              type="button"
              role="radio"
              aria-checked={key === p.key}
              onClick={() => setKey(p.key)}
              className={cn(
                "rounded-box border px-3 py-2.5 text-left text-body transition-colors",
                key === p.key
                  ? "border-accent bg-accent/5 text-ink"
                  : "border-border text-secondary-text hover:bg-background-modal",
              )}
            >
              <span className="font-semibold text-ink">{p.label}</span>
              {p.key === "destination" && refund?.code ? (
                <span className="ml-2 font-mono text-caption">{refund.code}</span>
              ) : null}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-caption font-medium text-secondary-text">Message on the card</span>
          <Textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={300}
          />
        </label>
        <p className="text-caption text-secondary-text">
          Button: <span className="font-semibold text-ink">{preset.card.cta}</span>
        </p>
      </div>
    </Dialog>
  );
}
