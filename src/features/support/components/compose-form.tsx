"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Select } from "@/components/ui";
import { cn } from "@/lib/cn";

import { signSupportUpload, startConversation } from "../actions";
import { useAttachments } from "../attachments";
import { TOPICS, type TopicKey } from "../help-content";
import { AttachButton, AttachmentTray } from "./attachment-tray";

const PLACEHOLDER: Record<TopicKey, string> = {
  delivery: "Tell us what you’re waiting for and anything the driver should know.",
  refund: "Which refund, and what’s happened so far?",
  address: "Where should it go instead? Include a landmark and a phone number for the driver.",
  damaged: "What’s damaged? Describe it and when it arrived.",
  payment: "What went wrong with the payment? Include the reference if you have it.",
  other: "How can we help?",
  scam: "Who contacted you, what did they ask you to pay, and to which number? Never send money outside the app.",
};

/** Start a conversation: topic, optional order, message. Opens the thread when sent. */
export function ComposeForm({ orders, defaultTopic, defaultOrder, note }: { orders: Array<{ id: string; code: string; title: string }>; defaultTopic: TopicKey; defaultOrder: string | null; note: string | null }) {
  const router = useRouter();
  const [topic, setTopic] = useState<TopicKey>(defaultTopic);
  const [order, setOrder] = useState(defaultOrder ?? "");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const picked = orders.find((o) => o.id === order) ?? null;
  const attach = useAttachments(signSupportUpload);
  const damaged = topic === "damaged";

  function submit() {
    setError(null);
    if (body.trim().length < 3) return setError("Write a few words so we know how to help.");
    if (attach.uploading) return setError("Wait a moment - your attachments are still uploading.");
    if (damaged && !attach.ready.some((f) => f.content_type.startsWith("image/"))) return setError("Add at least one photo of the damage.");
    if (damaged && !picked) return setError("Choose the order that arrived damaged.");
    start(async () => {
      const r = await startConversation({ topic, order: picked?.id ?? null, orderCode: picked?.code ?? null, body, clientId: crypto.randomUUID(), attachments: attach.ready });
      if (!r.ok) return setError(r.error.detail);
      router.push(`/support/${r.data.id}`);
    });
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex flex-col gap-5"
    >
      <fieldset>
        <legend className="mb-2 font-medium text-caption text-secondary-text">What’s it about?</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {TOPICS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="radio"
              aria-checked={topic === t.key}
              onClick={() => setTopic(t.key)}
              className={cn("h-10 rounded-full border px-4 font-semibold text-body transition-colors duration-150", topic === t.key ? "border-accent bg-accent/5 text-accent" : "border-border bg-surface text-ink hover:bg-background-modal")}
            >
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>

      {orders.length ? (
        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-caption text-secondary-text">Which order? (optional)</span>
          <Select value={order} onChange={(e) => setOrder(e.target.value)} className="h-12 lg:h-12 lg:text-body-lg">
            <option value="">Not about a specific order</option>
            {orders.map((o) => (
              <option key={o.id} value={o.id}>
                {o.code} · {o.title}
              </option>
            ))}
          </Select>
        </label>
      ) : null}

      <label className="flex flex-col gap-1.5">
        <span className="font-medium text-caption text-secondary-text">Message</span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={5}
          maxLength={4000}
          placeholder={PLACEHOLDER[topic]}
          className="rounded-btn border border-border bg-surface px-3.5 py-3 text-input-mobile text-ink leading-6 outline-none transition-shadow placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/15 lg:text-body-lg"
        />
      </label>

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <AttachButton onFiles={attach.add} disabled={attach.full || pending} className="size-11" />
          <span className="text-body text-secondary-text">
            {damaged ? "Add photos of the damage (required)" : "Add photos or a PDF (optional)"}
            <span className="block text-caption text-muted">Up to 5 · JPG, PNG, WebP, HEIC or PDF · 10 MB each</span>
          </span>
        </div>
        <AttachmentTray files={attach.files} onRemove={attach.remove} />
        {attach.notice ? (
          <p role="status" className="text-caption text-danger">
            {attach.notice}
          </p>
        ) : null}
      </div>

      {damaged && note ? <p className="eka-fade rounded-card border border-callout-warn-border bg-callout-warn px-4 py-3 text-body text-callout-warn-fg">{note}</p> : null}
      {error ? (
        <p role="alert" className="text-body text-danger">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={pending || attach.uploading} className="h-12 rounded-btn bg-primary font-bold text-body-lg text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60">
        {pending ? "Sending…" : attach.uploading ? "Uploading…" : "Send message"}
      </button>
    </form>
  );
}
