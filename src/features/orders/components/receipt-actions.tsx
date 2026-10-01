"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { emailReceipt } from "@/features/account/account-actions";

/** Header "Share": the phone's share sheet, else copy the link. */
export function ShareReceipt({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        const url = window.location.href;
        if (navigator.share) {
          try {
            await navigator.share({ title, url });
            return;
          } catch {
            /* cancelled */
          }
        }
        await navigator.clipboard?.writeText(url).catch(() => undefined);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      }}
      className="px-3 font-semibold text-accent text-body"
    >
      {copied ? "Link copied" : "Share"}
    </button>
  );
}

/**
 * Download PDF (A12 route, else the print dialog's "Save as PDF") and Email to
 * me - offered once the backend serves receipts; it needs a confirmed email.
 */
export function ReceiptButtons({ orderId, pdfUrl, email }: { orderId: string; pdfUrl: string | null; email?: { address: string; verified: boolean } | null }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const cls = "inline-flex h-12 items-center justify-center rounded-btn font-bold text-body-lg transition-transform active:scale-[0.98]";
  const canEmail = email !== undefined;
  return (
    <div className="no-print flex flex-col gap-2">
      <div className={canEmail ? "grid grid-cols-2 gap-2.5" : "grid"}>
        {pdfUrl ? (
          <a href={pdfUrl} className={`${cls} bg-primary text-primary-foreground`}>Download PDF</a>
        ) : (
          <button type="button" onClick={() => window.print()} className={`${cls} bg-primary text-primary-foreground`}>Download PDF</button>
        )}
        {canEmail ? (
          email?.verified ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => start(async () => { const r = await emailReceipt(orderId); setMsg(r.ok ? `Sent to ${email.address}.` : r.error.detail); })}
              className={`${cls} border border-border bg-surface text-ink disabled:opacity-60`}
            >
              {pending ? "Sending…" : "Email to me"}
            </button>
          ) : (
            <Link href="/account/profile" className={`${cls} border border-border bg-surface text-ink`}>Email to me</Link>
          )
        ) : null}
      </div>
      {canEmail && !email?.verified ? <p className="text-center text-caption text-secondary-text">{email ? "Confirm your email first - we sent you a link." : "Add an email in your profile to get receipts by email."}</p> : null}
      {msg ? <p role="status" className="text-center text-body text-secondary-text">{msg}</p> : null}
    </div>
  );
}
