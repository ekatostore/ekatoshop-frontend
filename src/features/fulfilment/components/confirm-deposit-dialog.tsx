"use client";

import { Info, Paperclip } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, Input, Select } from "@/components/ui";
import {
  UploadError,
  uploadFailureReason,
  uploadToCloudinary,
} from "@/features/uploads/cloudinary";
import { signUpload } from "@/features/uploads/sign";

import { advancePOStage, recordSupplierPayment } from "../actions";
import type { PurchaseOrder, SupplierPaymentKind, SupplierPaymentMethod } from "../types";

const METHODS = ["Bank wire · Stanbic", "Bank wire · GCB", "Bank wire · Ecobank", "Alipay / agent"];

/** The API takes a method code; the bank name in the label is for staff only. */
const methodCode = (label: string): SupplierPaymentMethod =>
  /alipay/i.test(label) ? "alipay" : /wire/i.test(label) ? "bank_wire" : "other";

/** Share of a decimal-string total, rounded to whole units, as a plain string. */
function share(total: string | null, pct: number): string {
  const n = Number(total);
  return Number.isFinite(n) && n > 0 ? String(Math.round((n * pct) / 100)) : "";
}

/**
 * Confirm deposit (or balance) paid for a PO (wireframe 19). Records the
 * outbound payment in the ledger (POST purchase-orders/{id}/pay/, money
 * guard) and, for a deposit, moves the PO on to production when the viewer
 * can edit shipments. The wire confirmation uploads straight to Cloudinary.
 */
export function ConfirmDepositDialog({
  open,
  onClose,
  po,
  kind = "deposit",
  canAdvance,
}: {
  open: boolean;
  onClose: () => void;
  po: PurchaseOrder;
  kind?: SupplierPaymentKind;
  /** shipments:edit - to move the PO to in_production after the deposit. */
  canAdvance: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const pct =
    kind === "deposit" ? Number(po.deposit_pct ?? 30) : 100 - Number(po.deposit_pct ?? 30);
  const [cny, setCny] = useState("");
  const [ghs, setGhs] = useState("");
  const [method, setMethod] = useState(METHODS[0] ?? "");
  const [bankRef, setBankRef] = useState("");
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCny(
      kind === "deposit" && po.deposit_due_cny
        ? String(Math.round(Number(po.deposit_due_cny)))
        : share(po.total_cny, pct),
    );
    setGhs(share(po.total_ghs, pct));
    setBankRef("");
    setFileUrl(null);
    setFileName("");
  }, [open, kind, pct, po.total_cny, po.total_ghs, po.deposit_due_cny]);

  async function attach(file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const signed = await signUpload("misc");
      if (!signed.ok) throw new Error(signed.error.detail);
      setFileUrl(await uploadToCloudinary(file, signed.data));
      setFileName(file.name);
    } catch (e) {
      // A refused sign request explains itself; an upload failure gets the plain reason.
      setError(
        e instanceof UploadError || !(e instanceof Error)
          ? `The file didn’t upload. ${uploadFailureReason(e)}`
          : e.message,
      );
    } finally {
      setUploading(false);
    }
  }

  function confirm() {
    setError(null);
    startTransition(async () => {
      const res = await recordSupplierPayment(po.id, {
        kind,
        amount: ghs.replace(/,/g, ""),
        amount_cny: cny.replace(/,/g, "") || undefined,
        method: methodCode(method),
        bank_ref: bankRef.trim() || undefined,
        wire_confirmation_url: fileUrl ?? undefined,
      });
      if (!res.ok) {
        setError(res.error.fieldErrors?.amount?.[0] ?? res.error.detail);
        return;
      }
      if (kind === "deposit" && canAdvance && res.data.po_stage === "deposit_confirmed") {
        const moved = await advancePOStage(po.id, "in_production");
        if (!moved.ok)
          toast.warning(
            `Deposit recorded, but the PO stayed at "deposit confirmed": ${moved.error.detail}`,
          );
      }
      toast.success(
        kind === "deposit" ? `Deposit confirmed for ${po.code}` : `Balance recorded for ${po.code}`,
      );
      onClose();
      router.refresh();
    });
  }

  const title =
    kind === "deposit" ? `Confirm deposit paid - ${po.code}` : `Confirm balance paid - ${po.code}`;
  const valid = Number(ghs.replace(/,/g, "")) > 0;

  return (
    <Dialog
      open={open}
      onClose={pending ? () => undefined : onClose}
      size="md"
      hideClose
      title={title}
      description={
        kind === "deposit"
          ? "Records the outbound payment in the ledger and moves the PO to production."
          : "Records the balance payment in the ledger. The supplier releases the goods for shipping."
      }
      footer={
        <>
          <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button size="desktop" loading={pending} disabled={!valid || uploading} onClick={confirm}>
            {kind === "deposit" ? "Confirm deposit" : "Confirm balance"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        {error ? <Callout tone="error">{error}</Callout> : null}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field quiet label="Amount sent">
            {(f) => (
              <span className="flex h-input-mobile items-center gap-1.5 rounded-input-sm border border-border bg-surface px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 lg:h-input-desktop">
                <span className="font-mono text-body-lg text-ink">¥</span>
                <input
                  {...f}
                  inputMode="decimal"
                  value={cny}
                  onChange={(e) => setCny(e.target.value)}
                  className="min-w-0 flex-1 bg-transparent font-mono text-body-lg text-ink outline-none"
                />
              </span>
            )}
          </Field>
          <Field quiet label="Charged to account (₵)">
            {(f) => (
              <Input
                {...f}
                inputMode="decimal"
                value={ghs}
                onChange={(e) => setGhs(e.target.value)}
                className="font-mono"
              />
            )}
          </Field>
          <Field quiet label="Method">
            {(f) => (
              <Select {...f} value={method} onChange={(e) => setMethod(e.target.value)}>
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field quiet label="Bank reference">
            {(f) => (
              <Input
                {...f}
                value={bankRef}
                onChange={(e) => setBankRef(e.target.value)}
                className="font-mono"
                placeholder="STB-…"
              />
            )}
          </Field>
        </div>

        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-box border border-dashed border-border px-4 py-3.5 text-body text-secondary-text focus-within:border-accent hover:bg-table-head">
          <Paperclip className="size-4" aria-hidden />
          {uploading
            ? "Uploading…"
            : fileName
              ? `Attached: ${fileName}`
              : "Attach wire confirmation (PDF / image)"}
          <input
            type="file"
            accept="application/pdf,image/*"
            className="sr-only"
            onChange={(e) => attach(e.target.files?.[0])}
          />
        </label>

        <div className="flex gap-2.5 rounded-box border border-callout-info-border bg-callout-info px-3.5 py-3 text-body text-callout-info-fg">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>Finance or Owner role required. This writes to the ledger and the audit log.</p>
        </div>
      </div>
    </Dialog>
  );
}
