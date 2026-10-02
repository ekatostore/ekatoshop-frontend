"use client";

import { Pencil, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";

import { deleteSupplier, restoreSupplier } from "../actions";

/**
 * Edit / Remove (or Restore) for the selected supplier. Removing deactivates:
 * past purchase orders and products keep the supplier, it just leaves the list
 * and the pickers. The backend refuses while purchase orders are still open.
 */
export function SupplierActions({ id, name, active }: { id: string; name: string; active: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function remove() {
    setError(null);
    startTransition(async () => {
      const res = await deleteSupplier(id);
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      setConfirming(false);
      toast.success(`${name} removed`);
      router.push("/ops/catalog?tab=suppliers");
      router.refresh();
    });
  }

  function restore() {
    startTransition(async () => {
      const res = await restoreSupplier(id);
      if (!res.ok) {
        toast.error(res.error.detail);
        return;
      }
      toast.success(`${name} restored`);
      router.push(`/ops/catalog?tab=suppliers&supplier=${id}`);
      router.refresh();
    });
  }

  if (!active) {
    return (
      <Button intent="secondary" size="desktop" onClick={restore} loading={pending}>
        <RotateCcw className="size-4" aria-hidden /> Restore supplier
      </Button>
    );
  }

  return (
    <>
      <div className="flex gap-2">
        <Link href={`/ops/catalog/suppliers/${id}`} className={buttonVariants({ intent: "secondary", size: "desktop", className: "flex-1" })}>
          <Pencil className="size-4" aria-hidden /> Edit
        </Link>
        <Button intent="danger" size="desktop" onClick={() => { setError(null); setConfirming(true); }} aria-label={`Remove ${name}`}>
          <Trash2 className="size-4" aria-hidden /> Remove
        </Button>
      </div>
      <Dialog
        open={confirming}
        onClose={() => { if (!pending) setConfirming(false); }}
        title={`Remove ${name}?`}
        footer={
          <>
            <Button intent="ghost" onClick={() => setConfirming(false)} disabled={pending}>Cancel</Button>
            <Button intent="danger" onClick={remove} loading={pending}>Remove supplier</Button>
          </>
        }
      >
        <div className="flex flex-col gap-3 text-body text-secondary-text">
          <p>
            They’ll leave the supplier list and can’t be picked for new products or purchase orders. Past purchase orders and products keep them, and you can restore them later.
          </p>
          {error ? <Callout tone="error">{error}</Callout> : null}
        </div>
      </Dialog>
    </>
  );
}

/**
 * Brings the supplier panel into view when the selection changes - on narrower
 * screens it sits below the table, so clicking a supplier seemed to do nothing.
 * Not on first load, and not when the panel is already visible (wide screens).
 */
export function RevealOnSelect({ id }: { id: string }) {
  const [first, setFirst] = useState<string | null>(null);
  useEffect(() => {
    if (first === null) {
      setFirst(id);
      return;
    }
    const panel = document.getElementById("supplier-detail");
    if (!panel) return;
    const r = panel.getBoundingClientRect();
    if (r.top >= window.innerHeight || r.bottom <= 0) panel.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [id, first]);
  return null;
}
