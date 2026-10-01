"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { AdornedInput, Button, Callout, Dialog, Field, InfoNote, Input, MobileRow, MobileRows, Select } from "@/components/ui";
import { saveCategory, saveDutyClass } from "@/features/catalog/actions";
import { effectiveDutyClass } from "@/features/catalog/category-order";
import type { Category, DutyClass } from "@/features/catalog/types";
import { cn } from "@/lib/cn";

import { ChoiceSetting, Grid, NumberSetting, SettingsCard, TextSetting, ToggleSetting } from "./fields";
import { landedExample } from "./duty";
import { useSettings } from "./settings-shell";

const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";
const pct = (rate: string) => {
  const n = Number(rate);
  return Number.isFinite(n) ? `${n <= 1 && n > 0 ? n * 100 : n}%` : rate;
};

/** Settings → Tax & duty (wireframe 40). */
export function TaxTab({
  dutyClasses,
  categories,
  liveByClass,
  canEditDuty,
}: {
  dutyClasses: DutyClass[];
  categories: Category[];
  /** Live campaigns per effective duty class id. */
  liveByClass: Record<string, number>;
  canEditDuty: boolean;
}) {
  const s = useSettings();
  const [editing, setEditing] = useState<DutyClass | null>(null);
  const includeCosts = s.get<boolean>("tax", "include_import_costs_in_price");

  const usage = useMemo(() => {
    const map = new Map<string, Category[]>();
    for (const c of categories) {
      const id = effectiveDutyClass(c, categories);
      if (!id) continue;
      map.set(id, [...(map.get(id) ?? []), c]);
    }
    return map;
  }, [categories]);

  const appliesTo = (d: DutyClass) => {
    const cats = usage.get(d.id) ?? [];
    if (!cats.length) return { text: d.applies_to || "-", paused: false };
    const tops = cats.filter((c) => !c.parent || !cats.some((p) => p.id === c.parent));
    const paused = tops.length > 0 && tops.every((c) => c.is_visible === false);
    return { text: `${tops.map((c) => c.name).join(", ")}${paused ? " (paused)" : ""}`, paused };
  };

  return (
    <>
      <SettingsCard title="VAT & levies">
        <Grid>
          <NumberSetting group="tax" k="vat_pct" label="VAT" suffix="%" />
          <ChoiceSetting group="tax" k="vat_display" label="Shown to customers as" />
          <LeviesSetting />
        </Grid>
        <Grid cols={2}>
          <TextSetting group="tax" k="tin" label="TIN on receipts" placeholder="C00…" />
          <ChoiceSetting group="tax" k="receipt_format" label="Receipt format" />
        </Grid>
      </SettingsCard>

      <SettingsCard
        title="Import duty by category class"
        action={
          canEditDuty ? (
            <Link href="/ops/catalog?tab=duty" className="font-semibold text-accent text-body hover:underline">
              Edit classes
            </Link>
          ) : undefined
        }
      >
        {dutyClasses.length === 0 ? (
          <p className="text-body text-secondary-text">No duty classes yet.</p>
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-box border border-border-card md:block">
              <table className="w-full min-w-[560px] border-collapse text-body">
                <thead className="border-border-hairline border-b bg-table-head">
                  <tr>
                    <th className={`${HEAD} pl-3`}>Duty class</th>
                    <th className={HEAD}>Duty</th>
                    <th className={HEAD}>Applies to</th>
                    <th className={HEAD}>In landed cost</th>
                  </tr>
                </thead>
                <tbody>
                  {dutyClasses.map((d) => {
                    const a = appliesTo(d);
                    return (
                      <tr key={d.id} className="border-border-hairline border-b last:border-0 hover:bg-table-head">
                        <td className="px-3 py-2.5">
                          {canEditDuty ? (
                            <button type="button" onClick={() => setEditing(d)} className="text-left text-ink hover:underline">
                              {d.name}
                            </button>
                          ) : (
                            <span className="text-ink">{d.name}</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-bold font-mono text-ink">{pct(d.duty_rate)}</td>
                        <td className="px-3 py-2.5 text-ink">{a.text}</td>
                        <td className={cn("px-3 py-2.5 font-semibold", a.paused ? "text-muted" : d.included_in_landed_cost === false ? "text-secondary-text" : "text-signal-good")}>
                          {d.included_in_landed_cost === false ? "No" : "Yes"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <MobileRows>
              {dutyClasses.map((d) => (
                <MobileRow
                  key={d.id}
                  onClick={canEditDuty ? () => setEditing(d) : undefined}
                  title={d.name}
                  trailing={pct(d.duty_rate)}
                  meta={`${appliesTo(d).text} · ${d.included_in_landed_cost === false ? "not in landed cost" : "in landed cost"}`}
                />
              ))}
            </MobileRows>
          </>
        )}
        <InfoNote>
          Duty class is set per category (
          <Link href="/ops/catalog?tab=categories" className="font-semibold underline">
            Categories
          </Link>
          ) and feeds the landed-cost estimate when a campaign is created.
        </InfoNote>
      </SettingsCard>

      <SettingsCard title="Clearing & freight">
        <Grid>
          <NumberSetting group="tax" k="clearing_agent_fee" label="Clearing agent fee" prefix="₵" suffix="per container" />
          <NumberSetting group="tax" k="port_handling_fee" label="Port handling" prefix="₵" suffix="per container" />
          <ChoiceSetting group="tax" k="freight_allocation" label="Freight allocation" />
        </Grid>
        <ToggleSetting
          group="tax"
          k="include_import_costs_in_price"
          title="Include duty, freight and clearing in the customer price"
          hint={includeCosts ? "On - buyers pay nothing on delivery. This is stated on every campaign page." : "Off - buyers pay duty and clearing on delivery. Campaign pages must say so."}
        />
        <ToggleSetting group="tax" k="recalc_landed_on_actuals" title="Recalculate landed cost when actual clearing costs are entered" hint="Updates margin reporting; never changes a price a buyer already locked." />
      </SettingsCard>

      {editing ? (
        <DutyClassDialog dutyClass={editing} categories={categories} live={liveByClass[editing.id] ?? 0} onClose={() => setEditing(null)} />
      ) : null}
    </>
  );
}

/** "2.5% + 2.5%" - NHIL and GETFund edited in one field. */
function LeviesSetting() {
  const s = useSettings();
  const nhil = s.get<number>("tax", "nhil_pct");
  const getfund = s.get<number>("tax", "getfund_pct");
  const num = (v: string) => Number(v.replace(/[^\d.]/g, "")) || 0;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-medium text-label text-secondary-text">NHIL + GETFund</span>
      <span className="flex h-input-mobile items-center gap-1 rounded-input-sm border border-border bg-surface px-3 font-mono text-body-lg text-ink focus-within:border-accent lg:h-input-desktop">
        <input aria-label="NHIL %" inputMode="decimal" disabled={!s.canEdit} defaultValue={nhil} key={`n${nhil}`} onBlur={(e) => s.set("tax", "nhil_pct", num(e.target.value))} className="w-9 bg-transparent text-right outline-none" />
        % +
        <input aria-label="GETFund %" inputMode="decimal" disabled={!s.canEdit} defaultValue={getfund} key={`g${getfund}`} onBlur={(e) => s.set("tax", "getfund_pct", num(e.target.value))} className="w-9 bg-transparent text-right outline-none" />%
      </span>
    </div>
  );
}

/**
 * Edit duty class (settings editor). Rate, HS codes, which categories use
 * it, and whether it's in landed cost - with a worked ₵1,000 CIF example.
 * Saving a class never re-prices what buyers have locked.
 */
function DutyClassDialog({ dutyClass, categories, live, onClose }: { dutyClass: DutyClass; categories: Category[]; live: number; onClose: () => void }) {
  const router = useRouter();
  const s = useSettings();
  const [rate, setRate] = useState(pct(dutyClass.duty_rate).replace("%", ""));
  const [hs, setHs] = useState(dutyClass.hs_codes ?? "");
  const [include, setInclude] = useState(dutyClass.included_in_landed_cost !== false);
  const owned = useMemo(() => new Set(categories.filter((c) => c.duty_class === dutyClass.id).map((c) => c.id)), [categories, dutyClass.id]);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(owned));
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const levies = s.get<number>("tax", "vat_pct") + s.get<number>("tax", "nhil_pct") + s.get<number>("tax", "getfund_pct");
  const rateNum = Number(rate) || 0;
  const ex = landedExample(1000, rateNum, levies, include);
  const names = categories.filter((c) => picked.has(c.id)).map((c) => c.name);
  const ced = (n: number) => `₵ ${n.toLocaleString("en-GH")}`;

  function toggle(c: Category) {
    // A top-level category always needs a class - move it from its new class instead.
    if (owned.has(c.id) && !c.parent) return;
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(c.id)) next.delete(c.id);
      else next.add(c.id);
      return next;
    });
  }

  function save() {
    setError(null);
    if (!(rateNum >= 0 && rateNum <= 100)) {
      setError("Duty rate must be between 0 and 100%.");
      return;
    }
    startTransition(async () => {
      const res = await saveDutyClass(
        { name: dutyClass.name, duty_rate: rateNum.toFixed(2), hs_codes: hs.trim(), applies_to: names.join(", "), included_in_landed_cost: include },
        dutyClass.id,
      );
      if (!res.ok) {
        setError(res.error.fieldErrors?.duty_rate?.[0] ?? res.error.detail);
        return;
      }
      const changes = categories.filter((c) => picked.has(c.id) !== owned.has(c.id));
      for (const c of changes) {
        const add = picked.has(c.id);
        const r = await saveCategory({ name: c.name, parent: c.parent, sort_order: c.sort_order, duty_class: add ? dutyClass.id : null }, c.id);
        if (!r.ok) {
          setError(`${c.name}: ${r.error.detail}`);
          return;
        }
      }
      toast.success(`${dutyClass.name} saved`);
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      open
      onClose={pending ? () => undefined : onClose}
      size="md"
      hideClose
      title={`Edit duty class - ${dutyClass.name}`}
      description="Duty feeds every landed-cost estimate. Changing it does not touch prices buyers have already locked."
      footer={
        <>
          <Button intent="ghost" size="desktop" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button size="desktop" loading={pending} onClick={save}>
            Save duty class
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        {error ? <Callout tone="error">{error}</Callout> : null}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field quiet label="Duty rate">
            {(f) => <AdornedInput {...f} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ""))} suffix="%" />}
          </Field>
          <Field quiet label="HS code group">
            {(f) => <Input {...f} value={hs} onChange={(e) => setHs(e.target.value)} className="font-mono" placeholder="8517 · 8528" />}
          </Field>
          <div className="relative flex flex-col gap-1.5">
            <span className="font-medium text-label text-secondary-text" id="applies-label">
              Applies to categories
            </span>
            <button
              type="button"
              aria-expanded={open}
              aria-labelledby="applies-label"
              onClick={() => setOpen((o) => !o)}
              className="flex h-input-mobile items-center justify-between gap-2 rounded-input-sm border border-border bg-surface px-3 text-left text-body-lg text-ink lg:h-input-desktop"
            >
              <span className="truncate">{names.join(", ") || "None"}</span>
              <ChevronDown className="size-4 shrink-0 text-secondary-text" />
            </button>
            {open ? (
              <div className="absolute top-full right-0 left-0 z-10 mt-1 max-h-56 overflow-y-auto rounded-box border border-border bg-surface p-1.5 shadow-modal">
                {categories.map((c) => {
                  const locked = owned.has(c.id) && !c.parent;
                  return (
                    <label key={c.id} className={cn("flex items-center gap-2 rounded px-2 py-1.5 text-body", locked ? "text-secondary-text" : "hover:bg-table-head", c.parent && "pl-6")}>
                      <input type="checkbox" checked={picked.has(c.id)} disabled={locked} onChange={() => toggle(c)} className="size-4 accent-accent" />
                      {c.name}
                      {locked ? <span className="ml-auto text-caption">set in Categories</span> : null}
                    </label>
                  );
                })}
              </div>
            ) : null}
          </div>
          <Field quiet label="Include in landed cost">
            {(f) => (
              <Select {...f} value={include ? "yes" : "no"} onChange={(e) => setInclude(e.target.value === "yes")}>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </Select>
            )}
          </Field>
        </div>

        <section className="rounded-card border border-border-card p-4">
          <h3 className="mb-2 font-bold text-body-lg text-ink">Effect on a ₵1,000 CIF unit</h3>
          <dl className="text-body">
            {[
              [`Duty at ${rateNum}%${include ? "" : " (not in landed cost)"}`, ced(ex.duty)],
              [`VAT + levies (${levies}%)`, ced(ex.levies)],
              ["Freight & clearing share (est.)", ced(ex.freight)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 border-border-hairline border-b py-2">
                <dt className="text-secondary-text">{label}</dt>
                <dd className="font-mono text-ink">{value}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-3 pt-2">
              <dt className="text-secondary-text">Landed cost</dt>
              <dd className="font-bold font-mono text-signal-good">{ced(ex.landed)}</dd>
            </div>
          </dl>
        </section>

        {live > 0 ? (
          <InfoNote tone="warn">
            {live} live campaign{live === 1 ? " uses" : "s use"} this class. Their margin figures will be recalculated; customer prices stay as sold.
          </InfoNote>
        ) : null}
      </div>
    </Dialog>
  );
}
