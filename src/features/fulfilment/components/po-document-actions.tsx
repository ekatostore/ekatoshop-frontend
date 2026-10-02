"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui";

import { sendPoToSupplier } from "../actions";

/**
 * "Download PDF" prints the page (the browser's Save as PDF) until the
 * backend renders PO PDFs. "Send to supplier" emails it from the backend; if
 * it can't (e.g. no email on file), the backend's reason is shown.
 */
export function PoDocumentActions({
  poId,
  code,
}: {
  poId: string;
  code: string;
  /** No longer used here (the backend emails the supplier and explains if it can't); kept so callers needn't change. */
  supplierEmail?: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [sent, setSent] = useState(false);

  function send() {
    startTransition(async () => {
      const res = await sendPoToSupplier(poId);
      if (res.ok) {
        setSent(true);
        toast.success(`${code} sent${res.data.sent_to ? ` to ${res.data.sent_to}` : ""}`);
        return;
      }
      toast.error(res.error.detail);
    });
  }

  return (
    <div className="grid grid-cols-2 gap-3 print:hidden">
      <Button size="desktop" onClick={() => window.print()}>
        Download PDF
      </Button>
      <Button intent="ghost" size="desktop" loading={pending} disabled={sent} onClick={send}>
        {sent ? "Sent" : "Send to supplier"}
      </Button>
    </div>
  );
}
