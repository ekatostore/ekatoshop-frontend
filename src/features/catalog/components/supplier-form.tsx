"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { AddChip, Button, Callout, Field, Input, Select, TokenChip } from "@/components/ui";

import { saveSupplier } from "../actions";
import { placeLabel, splitPlace } from "../format";
import type { Category, Supplier } from "../types";

const TERMS = ["30% / 70% on BL", "50% / 50% on BL", "30% / 70% after inspection", "100% before shipping"];

function incoterms(city: string): string[] {
  const port = city || "port";
  return [`FOB ${port}`, `EXW ${port}`, "CIF Tema", "DDP Accra"];
}

/**
 * Add / edit supplier (wireframe 31). Trading terms feed MOQ suggestions on
 * campaign creation. "City / country" is one field split at the last comma.
 */
export function SupplierForm({ supplier, categories }: { supplier?: Supplier; categories: Category[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(supplier?.company_name ?? "");
  const [place, setPlace] = useState(supplier ? placeLabel(supplier).replace(/^-$/, "") : "");
  const [contact, setContact] = useState(supplier?.contact_person ?? "");
  const [phone, setPhone] = useState(supplier?.whatsapp_phone ?? "");
  const [email, setEmail] = useState(supplier?.email ?? "");
  const [moq, setMoq] = useState(supplier?.min_order_qty ? String(supplier.min_order_qty) : "");
  const [leadMin, setLeadMin] = useState(supplier?.lead_time_min ? String(supplier.lead_time_min) : "");
  const [leadMax, setLeadMax] = useState(supplier?.lead_time_max ? String(supplier.lead_time_max) : "");
  const [terms, setTerms] = useState(supplier?.payment_terms || TERMS[0] || "");
  const { city } = splitPlace(place);
  const incotermOptions = incoterms(city);
  const [incoterm, setIncoterm] = useState(supplier?.incoterm || "");
  const [cats, setCats] = useState<string[]>(supplier?.categories ?? []);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({});

  const incotermValue = incoterm || incotermOptions[0] || "";
  const termsList = TERMS.includes(terms) ? TERMS : [terms, ...TERMS];
  const incotermList = incotermOptions.includes(incotermValue) ? incotermOptions : [incotermValue, ...incotermOptions];
  const byId = new Map(categories.map((c) => [c.id, c]));
  const remaining = categories.filter((c) => !c.parent && !cats.includes(c.id));
  const leadBad = leadMin && leadMax && Number(leadMin) > Number(leadMax);

  function save() {
    setError(null);
    setFieldErrors({});
    if (!name.trim()) {
      setFieldErrors({ company_name: ["Company name is required."] });
      return;
    }
    const { city: c, country } = splitPlace(place);
    startTransition(async () => {
      const res = await saveSupplier(
        {
          company_name: name.trim(),
          city: c,
          country,
          contact_person: contact.trim(),
          whatsapp_phone: phone.trim(),
          email: email.trim(),
          min_order_qty: moq ? Number.parseInt(moq, 10) : null,
          lead_time_min: leadMin ? Number.parseInt(leadMin, 10) : null,
          lead_time_max: leadMax ? Number.parseInt(leadMax, 10) : null,
          payment_terms: terms,
          incoterm: incotermValue,
          categories: cats,
        },
        supplier?.id,
      );
      if (!res.ok) {
        setError(res.error.detail);
        setFieldErrors(res.error.fieldErrors ?? {});
        return;
      }
      toast.success(supplier ? "Supplier saved" : `${name.trim()} added`);
      router.push(`/ops/catalog?tab=suppliers&supplier=${res.data.id}`);
      router.refresh();
    });
  }

  const err = (k: string) => fieldErrors[k]?.[0];

  return (
    <section className="overflow-hidden rounded-card border border-border-card bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-border-hairline border-b px-4 py-4 sm:px-6">
        <div className="min-w-0">
          <p className="text-caption text-secondary-text">
            <Link href="/ops/catalog?tab=suppliers" className="hover:text-ink hover:underline">
              Suppliers
            </Link>
          </p>
          <h1 className="font-bold text-heading text-ink">{supplier ? supplier.company_name : "Add supplier"}</h1>
        </div>
        <Button size="desktop" loading={pending} disabled={Boolean(leadBad)} onClick={save} className="w-full sm:w-auto">
          Save supplier
        </Button>
      </header>

      <div className="flex flex-col gap-4 bg-background-desktop p-3 sm:p-6">
        {error && Object.keys(fieldErrors).length === 0 ? <Callout tone="error">{error}</Callout> : null}

        <section className="flex flex-col gap-3 rounded-card border border-border-card bg-surface p-4 sm:p-5">
          <h2 className="font-bold text-body-lg text-ink">Identity</h2>
          <Field quiet label="Company name" error={err("company_name")}>
            {(f) => <Input {...f} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field quiet label="City / country" hint="e.g. Ningbo, CN" error={err("city") ?? err("country")}>
              {(f) => <Input {...f} value={place} onChange={(e) => setPlace(e.target.value)} />}
            </Field>
            <Field quiet label="Contact person" error={err("contact_person")}>
              {(f) => <Input {...f} value={contact} onChange={(e) => setContact(e.target.value)} />}
            </Field>
            <Field quiet label="WhatsApp / phone" error={err("whatsapp_phone")}>
              {(f) => <Input {...f} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="font-mono" />}
            </Field>
            <Field quiet label="Email" error={err("email")}>
              {(f) => <Input {...f} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
            </Field>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-card border border-border-card bg-surface p-4 sm:p-5">
          <h2 className="font-bold text-body-lg text-ink">Trading terms - these feed MOQ suggestions</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field quiet label="Minimum order qty" error={err("min_order_qty")}>
              {(f) => <Input {...f} inputMode="numeric" value={moq} onChange={(e) => setMoq(e.target.value.replace(/\D/g, ""))} className="font-mono" />}
            </Field>
            <Field quiet label="Lead time (days)" error={leadBad ? "The first number should be the shorter time." : (err("lead_time_min") ?? err("lead_time_max"))}>
              {(f) => (
                <span className="flex items-center gap-2">
                  <Input {...f} aria-label="Shortest lead time" inputMode="numeric" value={leadMin} onChange={(e) => setLeadMin(e.target.value.replace(/\D/g, ""))} className="font-mono" />
                  <span className="text-secondary-text" aria-hidden>
                    –
                  </span>
                  <Input aria-label="Longest lead time" inputMode="numeric" value={leadMax} onChange={(e) => setLeadMax(e.target.value.replace(/\D/g, ""))} className="font-mono" />
                </span>
              )}
            </Field>
            <Field quiet label="Payment terms">
              {(f) => (
                <Select {...f} value={terms} onChange={(e) => setTerms(e.target.value)}>
                  {termsList.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field quiet label="Incoterm">
              {(f) => (
                <Select {...f} value={incotermValue} onChange={(e) => setIncoterm(e.target.value)}>
                  {incotermList.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-medium text-label text-secondary-text">Categories supplied</span>
            <div className="flex flex-wrap items-center gap-2">
              {cats.map((id) => (
                <TokenChip key={id} onRemove={() => setCats((c) => c.filter((x) => x !== id))} removeLabel={`Remove ${byId.get(id)?.name ?? "category"}`}>
                  {byId.get(id)?.name ?? "Unknown"}
                </TokenChip>
              ))}
              {adding ? (
                <Select
                  autoFocus
                  aria-label="Add a category"
                  wrapperClassName="w-48"
                  className="h-7 rounded-chip pl-2.5 text-body-sm lg:h-7 lg:text-body-sm"
                  value=""
                  onBlur={() => setAdding(false)}
                  onChange={(e) => {
                    if (e.target.value) setCats((c) => [...c, e.target.value]);
                    setAdding(false);
                  }}
                >
                  <option value="" disabled>
                    Choose…
                  </option>
                  {remaining.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              ) : remaining.length > 0 ? (
                <AddChip onClick={() => setAdding(true)}>Add</AddChip>
              ) : null}
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}
