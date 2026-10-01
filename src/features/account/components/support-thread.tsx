"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format/date";

import { replySupport } from "../actions";
import type { SupportThread as Thread } from "../types";

/**
 * Thread view + reply. Messages are read from the server-rendered thread;
 * sending a reply refreshes the route so the new message comes back in order
 * (kept simple over optimistic append - support isn't latency-sensitive).
 */
export function SupportThread({ thread }: { thread: Thread }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [pending, startTransition] = useTransition();

  function send() {
    const text = body.trim();
    if (!text) return;
    startTransition(async () => {
      const res = await replySupport(thread.id, text);
      if (!res.ok) {
        toast.error(res.error.detail);
        return;
      }
      setBody("");
      router.refresh();
    });
  }

  const resolved = thread.status === "resolved";

  return (
    <div className="flex flex-col gap-5">
      <ol className="flex flex-col gap-3">
        {thread.messages.map((message) => {
          const mine = message.author_type === "customer";
          return (
            <li key={message.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[85%] rounded-card px-3.5 py-2.5",
                  mine ? "bg-accent text-primary-foreground" : "bg-surface border border-border-card text-ink",
                )}
              >
                <p className="whitespace-pre-line text-body">{message.body}</p>
                <p
                  className={cn(
                    "mt-1 text-caption",
                    mine ? "text-primary-foreground/70" : "text-muted",
                  )}
                >
                  {mine ? "You" : "Support"} · {formatDateTime(message.created_at)}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <Textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder={resolved ? "Reply to reopen this request…" : "Write a reply…"}
          className="min-h-20"
        />
        <div className="flex justify-end">
          <Button type="submit" loading={pending} disabled={!body.trim()}>
            Send reply
          </Button>
        </div>
      </form>
    </div>
  );
}
