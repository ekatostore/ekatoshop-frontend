"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui";

import { sendPoToSupplier } from "../actions";

/**
 * "Download PDF" prints the page (the browser's Save as PDF) until the
 * backend renders PO PDFs. "Send to supplier" uses the proposed send
 * endpoint and falls back to an email draft to the supplier contact.
 */
export function PoDocumentActions({
  poId,
  code,
  supplierEmail,
}: {
  poId: string;
  code: string;
  supplierEmail: string | null;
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
      if (res.error.code === "not_available" && supplierEmail) {
        const subject = encodeURIComponent(`Purchase order ${code}`);
        const body = encodeURIComponent(`Please find purchase order ${code} attached.\n\nKind regards`);
        window.location.href = `mailto:${supplierEmail}?subject=${subject}&body=${body}`;
        toast.info("Opening an email draft - attach the downloaded PDF.");
        return;
      }
      toast.error(res.error.code === "not_available" ? "Sending needs a backend endpoint that isn't live yet, and the supplier has no email on file." : res.error.detail);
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
