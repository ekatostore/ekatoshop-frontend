/**
 * Template text helpers for the Messaging editor (wireframe 34). Pure.
 */

/** `{{ first_name }}` tokens, in order of appearance, without duplicates. */
export function templateVariables(body: string): string[] {
  const out: string[] = [];
  for (const m of body.matchAll(/\{\{\s*([a-z0-9_.]+)\s*\}\}/gi)) {
    const name = m[1] ?? "";
    if (name && !out.includes(name)) out.push(name);
  }
  return out;
}

/** Split a body into plain text and variable tokens, for highlighting. */
export function tokenize(body: string): { text: string; variable: boolean }[] {
  const parts: { text: string; variable: boolean }[] = [];
  let last = 0;
  for (const m of body.matchAll(/\{\{\s*[a-z0-9_.]+\s*\}\}/gi)) {
    const at = m.index ?? 0;
    if (at > last) parts.push({ text: body.slice(last, at), variable: false });
    parts.push({ text: m[0], variable: true });
    last = at + m[0].length;
  }
  if (last < body.length) parts.push({ text: body.slice(last), variable: false });
  return parts;
}

/** Realistic values for the device preview. Unknown variables render as [name]. */
export const SAMPLE_VALUES: Record<string, string> = {
  first_name: "Ama",
  name: "Ama Serwaa",
  product: "Silver Crest 5.5L Air Fryer",
  campaign: "Silver Crest 5.5L Air Fryer",
  eta: "24 Oct",
  link: "ekatostore.com/o/10388",
  order_code: "KG-10388",
  amount: "₵4,330",
  reference: "RF-2210",
  stage: "at our Spintex warehouse",
  deadline: "Fri 18 Sep",
  units_left: "12",
  tier_price: "₵4,250",
};

export function renderSample(body: string, values: Record<string, string> = SAMPLE_VALUES): string {
  return body.replace(/\{\{\s*([a-z0-9_.]+)\s*\}\}/gi, (_, name: string) => values[name] ?? `[${name}]`);
}

// GSM 03.38 basic set + extension table (extension chars cost 2).
const GSM_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXT = "^{}\\[~]|€\f";

export interface SmsCount {
  chars: number;
  segments: number;
  encoding: "GSM-7" | "Unicode";
  /** Characters that forced Unicode, if any (e.g. "-", "₵"). */
  unicodeChars: string[];
}

/**
 * SMS length the way carriers bill it: GSM-7 is 160 per single message, 153
 * per part once split; any character outside GSM-7 switches the whole message
 * to UCS-2 (70 / 67).
 */
export function smsCount(text: string): SmsCount {
  const chars = [...text];
  const unicodeChars = [...new Set(chars.filter((c) => !GSM_BASIC.includes(c) && !GSM_EXT.includes(c)))];
  if (unicodeChars.length > 0) {
    const n = chars.length;
    return { chars: n, segments: n === 0 ? 0 : n <= 70 ? 1 : Math.ceil(n / 67), encoding: "Unicode", unicodeChars };
  }
  const units = chars.reduce((sum, c) => sum + (GSM_EXT.includes(c) ? 2 : 1), 0);
  return { chars: chars.length, segments: units === 0 ? 0 : units <= 160 ? 1 : Math.ceil(units / 153), encoding: "GSM-7", unicodeChars: [] };
}

/** Channel limits for the editor footer. */
export const CHANNEL_LIMIT: Record<string, number> = { push: 178, whatsapp: 1024 };

export const CHANNEL_LABEL: Record<string, string> = { sms: "SMS", push: "Push", whatsapp: "WhatsApp", email: "Email" };

/** GHS per SMS segment per recipient. A setting is requested (gap); this matches the current provider rate. */
export const SMS_COST_PER_SEGMENT = 0.09;

/** Normalise the API's `channels` (JSON list or comma string) to lower-case keys. */
export function channelsOf(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(/[,\s]+/) : [];
  return list.map((c) => String(c).trim().toLowerCase()).filter(Boolean);
}
