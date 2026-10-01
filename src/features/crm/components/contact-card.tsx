"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, Input, Select } from "@/components/ui";
import { formatNational } from "@/lib/format/phone";

import { updateCustomerContact } from "../actions";

const CHANNEL: Record<string, string> = { sms: "SMS", whatsapp: "WhatsApp", push: "Push", email: "Email" };
const LANGUAGE: Record<string, string> = { en: "English", tw: "Twi" };

/** Contact card with a staff "Edit" (proposed PATCH - see the gap list). */
export function ContactCard({
  customer,
  canEdit,
}: {
  customer: { id: string; phone: string; email?: string; preferred_channel?: string; language?: string };
  canEdit: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState(customer.email ?? "");
  const [channel, setChannel] = useState(customer.preferred_channel ?? "sms");
  const [language, setLanguage] = useState(customer.language ?? "en");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const rows: [string, string, boolean][] = [
    ["Phone (MoMo)", formatNational(customer.phone), true],
    ["Email", customer.email || "-", false],
    ["Preferred channel", customer.preferred_channel ? (CHANNEL[customer.preferred_channel] ?? customer.preferred_channel) : "-", false],
    ["Language", customer.language ? (LANGUAGE[customer.language] ?? customer.language) : "-", false],
  ];

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await updateCustomerContact(customer.id, { email: email.trim(), preferred_channel: channel, language });
      if (!res.ok) {
        setError(res.error.fieldErrors?.email?.[0] ?? res.error.detail);
        return;
      }
      toast.success("Contact updated");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <section className="rounded-card border border-border-card bg-surface p-4 sm:p-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-bold text-title text-ink">Contact</h2>
        {canEdit ? (
          <button type="button" onClick={() => setOpen(true)} className="font-semibold text-accent text-body hover:underline">
            Edit
          </button>
        ) : null}
      </div>
      <dl className="text-body">
        {rows.map(([label, value, mono]) => (
          <div key={label} className="flex items-center justify-between gap-3 border-border-hairline border-b py-2 last:border-0">
            <dt className="text-secondary-text">{label}</dt>
            <dd className={`min-w-0 truncate text-right font-semibold text-ink ${mono ? "font-mono" : ""}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <Dialog
        open={open}
        onClose={pending ? () => undefined : () => setOpen(false)}
        hideClose
        title="Edit contact"
        description="The phone number is the login and MoMo number - the customer changes it themselves."
        footer={
          <>
            <Button intent="ghost" size="desktop" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button size="desktop" loading={pending} onClick={save}>
              Save
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {error ? <Callout tone="error">{error}</Callout> : null}
          <Field quiet label="Email">
            {(f) => <Input {...f} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field quiet label="Preferred channel">
              {(f) => (
                <Select {...f} value={channel} onChange={(e) => setChannel(e.target.value)}>
                  {Object.entries(CHANNEL).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field quiet label="Language">
              {(f) => (
                <Select {...f} value={language} onChange={(e) => setLanguage(e.target.value)}>
                  {Object.entries(LANGUAGE).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
        </div>
      </Dialog>
    </section>
  );
}
