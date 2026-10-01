"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { AdornedInput, Button, Callout, Dialog, Field, InfoNote, Input, MobileRow, MobileRows, Pill, Select, Switch } from "@/components/ui";

import { ChoiceSetting, Grid, NumberSetting, SettingsCard, TextSetting, ToggleSetting } from "./fields";
import { createPaymentMethod, testPaymentCharge } from "./payment-actions";
import { type PaymentMethod, paymentStatusPill, PROVIDERS, SETTLEMENTS } from "./payment-types";
import { useSettings } from "./settings-shell";

const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";

/** Settings → Money (wireframe 40). */
export function MoneyTab({
  methods,
  fxRate,
  coverNow,
  canMoney,
}: {
  /** Null when the payment-methods endpoint isn't live. */
  methods: PaymentMethod[] | null;
  /** Latest effective CNY→GHS, or null if FX isn't readable. */
  fxRate: string | null;
  coverNow: number | null;
  canMoney: boolean;
}) {
  const s = useSettings();
  const [adding, setAdding] = useState(false);
  const threshold = s.get<number>("money", "fx_recheck_threshold_pct");
  const holdHours = s.get<number>("money", "bank_transfer_hold_hours");
  const minCover = s.get<number>("money", "min_float_cover");
  const pickup = s.get<boolean>("money", "warehouse_pickup_enabled");

  return (
    <>
      <SettingsCard title="Currency">
        <Grid>
          <ChoiceSetting group="money" k="display_currency" label="Display currency" />
          <ChoiceSetting group="money" k="supplier_currency" label="Supplier currency" />
          <ChoiceSetting group="money" k="rounding" label="Rounding" />
        </Grid>
      </SettingsCard>

      <SettingsCard title="Exchange rate">
        <Grid>
          <ChoiceSetting group="money" k="fx_source" label="Rate source" />
          <NumberSetting group="money" k="fx_buffer_pct" label="Safety buffer" prefix="+" suffix="%" decimals={1} hint="Protects margin between quote and payment." />
          <Field quiet label="Rate today" hint={fxRate ? "Includes the buffer. From the latest FX rate." : "No FX rate readable for your role."}>
            {(f) => <AdornedInput {...f} disabled readOnly value={fxRate ? `¥1 = ₵${Number(fxRate).toFixed(2)}` : "-"} />}
          </Field>
        </Grid>
        <ToggleSetting group="money" k="fx_recheck_enabled" title={`Re-check landed cost when the rate moves more than ${threshold}%`} hint="Warns on live campaigns whose margin has been eaten." />
      </SettingsCard>

      <SettingsCard
        title="Payment methods accepted"
        action={
          canMoney && s.canEdit ? (
            <button type="button" onClick={() => setAdding(true)} className="font-semibold text-accent text-body hover:underline">
              + Add method
            </button>
          ) : undefined
        }
      >
        {methods === null ? (
          <p className="rounded-box border border-border-card px-4 py-5 text-center text-body text-secondary-text">
            Payment methods are managed in Paystack today. The list shows here once the payment-methods endpoint is live.
          </p>
        ) : methods.length === 0 ? (
          <p className="text-body text-secondary-text">No payment methods set up.</p>
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-box border border-border-card md:block">
              <table className="w-full min-w-[560px] border-collapse text-body">
                <thead className="border-border-hairline border-b bg-table-head">
                  <tr>
                    <th className={`${HEAD} pl-3`}>Method</th>
                    <th className={HEAD}>Status</th>
                    <th className={HEAD}>Fee</th>
                    <th className={HEAD}>Settles</th>
                  </tr>
                </thead>
                <tbody>
                  {methods.map((m) => {
                    const pill = paymentStatusPill(m);
                    return (
                      <tr key={m.id} className="border-border-hairline border-b last:border-0">
                        <td className="px-3 py-2.5 text-ink">{m.label}</td>
                        <td className="px-3 py-2.5">
                          <Pill tone={pill.tone} className="rounded-input-sm px-1.5 font-semibold">
                            {pill.label}
                          </Pill>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-ink">{m.fee || "-"}</td>
                        <td className="px-3 py-2.5 text-ink">{m.settles}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <MobileRows>
              {methods.map((m) => {
                const pill = paymentStatusPill(m);
                return (
                  <MobileRow
                    key={m.id}
                    title={m.label}
                    trailing={m.fee || "-"}
                    meta={`Settles ${m.settles}`}
                    status={
                      <Pill tone={pill.tone} className="rounded-input-sm px-1.5 font-semibold">
                        {pill.label}
                      </Pill>
                    }
                  />
                );
              })}
            </MobileRows>
          </>
        )}
        <ToggleSetting group="money" k="bank_transfer_hold_enabled" title={`Hold the buyer’s tier for ${holdHours} hours on bank transfer`} hint="Reserves the unit while proof of payment is checked." />
      </SettingsCard>

      <SettingsCard title="Holding account & float">
        <Grid>
          <TextSetting group="money" k="held_account" label="Held funds account" mono={false} placeholder="Bank · account number" />
          <NumberSetting group="money" k="min_float_cover" label="Minimum float cover" suffix="× refund liability" decimals={2} hint="Alerts Finance when cover drops below this." />
          <Field quiet label="Cover right now">
            {(f) => <AdornedInput {...f} disabled readOnly value={coverNow === null ? "-" : `${coverNow.toFixed(2)}×`} className={coverNow !== null && coverNow < minCover ? "border-callout-error-border" : undefined} />}
          </Field>
        </Grid>
        <InfoNote tone="good">
          Customer money sits in this account and is only released when a campaign hits its target. Releases and refunds are Owner/Finance actions and always hit the ledger.
        </InfoNote>
      </SettingsCard>

      <SettingsCard title="Delivery pricing">
        <Grid>
          <NumberSetting group="money" k="delivery_fee_accra" label="Accra" prefix="₵" />
          <NumberSetting group="money" k="delivery_fee_other" label="Other regions" prefix="₵" />
          <ChoiceSetting group="money" k="free_delivery_over" label="Free delivery over" />
        </Grid>
        <ToggleSetting
          group="money"
          k="warehouse_pickup_enabled"
          title="Let buyers collect from the Spintex warehouse"
          hint={pickup ? "On - ₵0 pickup is offered at checkout." : "Off - turn on to offer ₵0 pickup at checkout."}
        />
      </SettingsCard>

      {adding ? <AddPaymentMethodDialog onClose={() => setAdding(false)} /> : null}
    </>
  );
}

/** Add payment method (settings editor). The method stays off until a ₵1 test charge succeeds. */
function AddPaymentMethodDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [provider, setProvider] = useState<string>(PROVIDERS[4].value);
  const [merchant, setMerchant] = useState("");
  const [fee, setFee] = useState("1.0%");
  const [settlement, setSettlement] = useState<string>("Instant");
  const [currency, setCurrency] = useState("GHS");
  const [apiKey, setApiKey] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [refunds, setRefunds] = useState(true);
  const [tested, setTested] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testing, startTest] = useTransition();
  const [saving, startSave] = useTransition();
  const manual = provider === "bank_transfer";
  const ready = merchant.trim() && (manual || apiKey.trim().length >= 8);

  function test() {
    setError(null);
    startTest(async () => {
      const res = await testPaymentCharge({ provider, merchant_id: merchant.trim(), api_key: apiKey.trim(), currency });
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      setTested(res.data.reference || "ok");
      toast.success("₵1 test charge went through and was refunded");
    });
  }

  function save() {
    setError(null);
    startSave(async () => {
      const res = await createPaymentMethod({
        provider,
        merchant_id: merchant.trim(),
        fee: fee.trim(),
        settlement,
        currency,
        api_key: apiKey.trim(),
        enabled: enabled && (manual || Boolean(tested)),
        allow_refunds: refunds,
      });
      if (!res.ok) {
        setError(res.error.fieldErrors?.api_key?.[0] ?? res.error.fieldErrors?.merchant_id?.[0] ?? res.error.detail);
        return;
      }
      toast.success("Payment method saved");
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      open
      onClose={saving || testing ? () => undefined : onClose}
      size="md"
      hideClose
      title="Add payment method"
      description="Appears at checkout for every buyer once it is switched on."
      footer={
        <>
          <Button intent="ghost" size="desktop" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button size="desktop" loading={saving} disabled={!ready} onClick={save}>
            Save method
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        {error ? <Callout tone="error">{error}</Callout> : null}
        <Field quiet label="Provider">
          {(f) => (
            <Select {...f} value={provider} onChange={(e) => { setProvider(e.target.value); setTested(null); }}>
              {PROVIDERS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field quiet label={manual ? "Account reference" : "Merchant ID"}>
            {(f) => <Input {...f} value={merchant} onChange={(e) => { setMerchant(e.target.value); setTested(null); }} className="font-mono" />}
          </Field>
          <Field quiet label="Fee">
            {(f) => <Input {...f} value={fee} onChange={(e) => setFee(e.target.value)} className="font-mono" placeholder="1.0%" />}
          </Field>
          <Field quiet label="Settlement">
            {(f) => (
              <Select {...f} value={settlement} onChange={(e) => setSettlement(e.target.value)}>
                {SETTLEMENTS.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field quiet label="Currency">
            {(f) => (
              <Select {...f} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                <option value="GHS">GHS</option>
              </Select>
            )}
          </Field>
        </div>
        {!manual ? (
          <Field quiet label="API key" hint="Stored encrypted; only the last four characters are ever shown.">
            {(f) => <Input {...f} type="password" autoComplete="off" value={apiKey} onChange={(e) => { setApiKey(e.target.value); setTested(null); }} className="font-mono" />}
          </Field>
        ) : null}
        <label className="flex items-start gap-3">
          <Switch checked={enabled} onCheckedChange={setEnabled} tone="success" label="Switch on at checkout" disabled={!manual && !tested} />
          <span className="flex flex-col">
            <span className="font-semibold text-body text-ink">Switch on at checkout</span>
            <span className="text-caption text-secondary-text">{manual || tested ? "Buyers see it at checkout once saved." : "Run a test charge first."}</span>
          </span>
        </label>
        <label className="flex items-center gap-3">
          <Switch checked={refunds} onCheckedChange={setRefunds} tone="success" label="Allow refunds through this method" />
          <span className="font-semibold text-body text-ink">Allow refunds through this method</span>
        </label>
        {!manual ? (
          <Button intent="ghost" size="desktop" block loading={testing} disabled={!ready} onClick={test}>
            {tested ? "Test charge passed ✓ - run again" : "Send ₵1 test charge"}
          </Button>
        ) : null}
      </div>
    </Dialog>
  );
}
