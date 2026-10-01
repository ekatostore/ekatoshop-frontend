/**
 * The receipt the page prints (A12). The backend's JSON is read tolerantly - 
 * its field names weren't in a schema - and anything missing comes from the
 * order-built fallback. Tax is only ever what the backend recorded.
 */

export interface Receipt {
  title: string;
  number: string;
  issued_at: string;
  seller: { name: string; address: string; tin: string };
  billed_to: { name: string; phone: string; address: string };
  lines: Array<{ description: string; campaign_code?: string; tier?: string; qty: number; unit: string; total: string }>;
  delivery: { label: string; amount: string } | null;
  vat: { rate: string; amount: string; included: boolean } | null;
  total: string;
  payment: { method: string; reference: string; paid_at: string } | null;
  notes: string[];
}

export const RECEIPT_TITLE = "Payment receipt - not a GRA VAT invoice";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const str = (...vs: unknown[]): string | undefined => {
  for (const v of vs) if ((typeof v === "string" && v.trim()) || typeof v === "number") return String(v);
  return undefined;
};
const amount = (v: unknown): string | undefined => {
  const o = obj(v);
  return o ? str(o.amount, o.amount_ghs, o.value) : str(v);
};

export function normalizeReceipt(raw: unknown, fallback: Receipt): Receipt {
  const r = obj(raw);
  if (!r) return fallback;
  const seller = obj(r.seller) ?? obj(r.issuer) ?? obj(r.company) ?? {};
  const billed = obj(r.billed_to) ?? obj(r.customer) ?? obj(r.buyer) ?? {};
  const rawLines = Array.isArray(r.lines) ? r.lines : Array.isArray(r.items) ? r.items : null;
  const lines = rawLines
    ?.map(obj)
    .filter((l): l is Obj => Boolean(l))
    .map((l) => ({
      description: str(l.description, l.title, l.name) ?? "",
      campaign_code: str(l.campaign_code),
      tier: str(l.tier, l.tier_label),
      qty: Number(str(l.qty, l.quantity) ?? 1),
      unit: amount(l.unit) ?? str(l.unit_price, l.unit_price_ghs) ?? "0",
      total: amount(l.total) ?? str(l.line_total, l.amount, l.total_ghs) ?? "0",
    }));
  const deliveryObj = obj(r.delivery);
  const deliveryAmt = deliveryObj ? amount(deliveryObj) : str(r.delivery_fee, r.delivery_fee_ghs);
  const vatObj = obj(r.vat);
  const vatAmt = vatObj ? amount(vatObj) : str(r.vat_amount, r.vat_amount_ghs);
  const vatRate = vatObj ? str(vatObj.rate, vatObj.pct, vatObj.label) : str(r.vat_pct, r.vat_rate);
  const pay = obj(r.payment);
  return {
    title: str(r.title) ?? RECEIPT_TITLE,
    number: str(r.number, r.receipt_number, r.code) ?? fallback.number,
    issued_at: str(r.issued_at, r.date, r.created_at) ?? fallback.issued_at,
    seller: { name: str(seller.name) ?? fallback.seller.name, address: str(seller.address) ?? fallback.seller.address, tin: str(seller.tin) ?? fallback.seller.tin },
    billed_to: { name: str(billed.name) ?? fallback.billed_to.name, phone: str(billed.phone) ?? fallback.billed_to.phone, address: str(billed.address) ?? fallback.billed_to.address },
    lines: lines?.length ? lines : fallback.lines,
    delivery: deliveryAmt !== undefined ? (Number(deliveryAmt) ? { label: str(deliveryObj?.label) ?? fallback.delivery?.label ?? "Delivery", amount: deliveryAmt } : null) : fallback.delivery,
    vat: vatAmt !== undefined ? (Number(vatAmt) ? { rate: vatRate ? (/%$/.test(vatRate) || /[a-z]/i.test(vatRate) ? vatRate : `${vatRate}%`) : "", amount: vatAmt, included: vatObj?.included !== false } : null) : fallback.vat,
    total: str(r.total, r.total_ghs, r.amount_paid) ?? fallback.total,
    payment: pay ? { method: str(pay.method, pay.label) ?? "", reference: str(pay.reference) ?? "", paid_at: str(pay.paid_at) ?? fallback.issued_at } : fallback.payment,
    notes: Array.isArray(r.notes) ? r.notes.filter((n): n is string => typeof n === "string") : fallback.notes,
  };
}
