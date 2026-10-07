import type { ShopCampaign, ShopTier } from "./types";

/**
 * Pure rules behind every campaign surface (cards, detail, join sheet,
 * checkout). No React. Money is display-only here - the server charges.
 *
 * Tier model (decided): tiers are campaign-wide bands on committed units.
 * Whoever joins while the campaign sits in a band pays that band's price and
 * keeps it ("you keep the price you joined at"). The backend's
 * `current_tier_id` wins when sent (API gap S1); until then the band is
 * derived from `committed_units` here.
 */

export type Tone = "good" | "warn" | "bad" | "info" | "neutral";

/* ───────── Tiers ───────── */

export type TierState = "closed" | "current" | "upcoming";

export interface TierBand {
  tier: ShopTier;
  min: number;
  max: number | null;
  price: number;
  state: TierState;
  /** Units until an upcoming band unlocks (0 otherwise). */
  unitsToUnlock: number;
}

export function tierBands(c: Pick<ShopCampaign, "tiers" | "committed_units"> & { current_tier_id?: string | null }): TierBand[] {
  const sorted = [...c.tiers].sort((a, b) => a.sequence - b.sequence);
  const bands = sorted.map((tier, i) => {
    const prevMax = i > 0 ? sorted[i - 1]?.max_quantity ?? null : null;
    const min = tier.min_quantity ?? (prevMax !== null ? prevMax + 1 : 1);
    return { tier, min, max: tier.max_quantity ?? null, price: Number(tier.unit_price_ghs) };
  });
  if (bands.length === 0) return [];
  const committed = Math.max(0, c.committed_units);
  // Server truth first: current_tier_id, then a tier marked current (S1); else derive from committed units.
  const serverCurrent = c.current_tier_id ?? sorted.find((t) => t.state === "current")?.id ?? null;
  let currentIndex = serverCurrent ? bands.findIndex((b) => b.tier.id === serverCurrent) : -1;
  if (currentIndex < 0) {
    currentIndex = bands.findIndex((b) => committed >= b.min && (b.max === null || committed <= b.max));
    if (currentIndex < 0) currentIndex = committed < (bands[0]?.min ?? 1) ? 0 : bands.length - 1;
  }
  return bands.map((b, i) => ({
    ...b,
    state: i < currentIndex ? "closed" : i === currentIndex ? "current" : "upcoming",
    unitsToUnlock: i > currentIndex ? (b.tier.units_to_unlock ?? Math.max(0, b.min - committed)) : 0,
  }));
}

export function currentBand(c: Parameters<typeof tierBands>[0]): TierBand | null {
  return tierBands(c).find((b) => b.state === "current") ?? null;
}

/** "Tier 2" from a label like "Tier 2 · 50–99", else by position. */
export function tierName(band: TierBand, index: number): string {
  const m = /tier\s*\d+/i.exec(band.tier.label);
  return m ? m[0].replace(/^t/, "T") : `Tier ${index + 1}`;
}

/** "50–99 units" / "100+ units". */
export function bandRange(band: Pick<TierBand, "min" | "max">): string {
  return band.max === null ? `${band.min}+` : `${band.min}–${band.max}`;
}

/* ───────── Progress ───────── */

export function unitsLeft(c: Pick<ShopCampaign, "moq_target" | "committed_units">): number {
  return Math.max(0, c.moq_target - c.committed_units);
}

export function moqReached(c: Pick<ShopCampaign, "moq_target" | "committed_units" | "status">): boolean {
  return c.status === "target_met" || c.committed_units >= c.moq_target;
}

/** 0–100, uncapped above (143 of 100 → 143). */
export function percent(c: Pick<ShopCampaign, "moq_target" | "committed_units">): number {
  return c.moq_target > 0 ? Math.round((c.committed_units / c.moq_target) * 100) : 0;
}

/** Green once it's close (≥75%) or reached, amber before - the designs' two bar colours. */
export function progressTone(c: Pick<ShopCampaign, "moq_target" | "committed_units" | "status">): "good" | "warn" {
  return moqReached(c) || percent(c) >= 75 ? "good" : "warn";
}

export function isOpen(c: Pick<ShopCampaign, "status" | "deadline">, now: Date): boolean {
  if (c.status === "failed" || c.status === "cancelled" || c.status === "draft") return false;
  return Date.parse(c.deadline) > now.getTime();
}

/* ───────── Time ───────── */

export interface Split {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
}

export function split(ms: number): Split {
  const t = Math.max(0, Math.floor(ms / 1000));
  return { days: Math.floor(t / 86400), hours: Math.floor((t % 86400) / 3600), minutes: Math.floor((t % 3600) / 60), seconds: t % 60, totalMs: Math.max(0, ms) };
}

const p2 = (n: number) => String(n).padStart(2, "0");

/** "14:22:07" under a day, "2d 11h" beyond. */
export function clock(ms: number): string {
  const s = split(ms);
  if (s.days > 0) return `${s.days}d ${p2(s.hours)}h`;
  return `${p2(s.hours)}:${p2(s.minutes)}:${p2(s.seconds)}`;
}

/** "14h 22m" under a day, "4d 03h" beyond, "22m" under an hour. */
export function words(ms: number): string {
  const s = split(ms);
  if (s.days > 0) return `${s.days}d ${p2(s.hours)}h`;
  if (s.hours > 0) return `${s.hours}h ${p2(s.minutes)}m`;
  return `${Math.max(1, s.minutes)}m`;
}

export const DAY_MS = 86_400_000;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * "14 Sep" in Ghana time - fixed month names (Intl's en-GB now says "Sept").
 * Ghana is UTC+0 with no daylight saving, so UTC fields *are* Ghana time: every
 * buyer sees the same date, and server and browser render identical text.
 * A bare "2026-09-22" is a calendar day. Optional year: "14 Sep 2026".
 */
export function dayMonth(iso: string | number | Date | null | undefined, withYear = false): string {
  const d = ghanaDate(iso);
  return d ? `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${withYear ? ` ${d.getUTCFullYear()}` : ""}` : "";
}

/** "closes today" / "closes tomorrow" / "closes 22 Sep" - for share messages (Ghana time). */
export function closesPhrase(deadline: string, now: Date): string {
  const d = ghanaDate(deadline);
  if (!d || d.getTime() <= now.getTime()) return "closed";
  const dayIndex = (x: Date) => Math.floor(x.getTime() / DAY_MS);
  const diff = dayIndex(d) - dayIndex(now);
  return diff === 0 ? "closes today" : diff === 1 ? "closes tomorrow" : `closes ${dayMonth(deadline)}`;
}

/** "10:22" in Ghana time. */
export function ghanaTime(iso: string | number | Date | null | undefined): string {
  const d = ghanaDate(iso);
  return d ? `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}` : "";
}

function ghanaDate(iso: string | number | Date | null | undefined): Date | null {
  if (iso === null || iso === undefined || iso === "") return null;
  const bare = typeof iso === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
  const d = bare ? new Date(Date.UTC(Number(bare[1]), Number(bare[2]) - 1, Number(bare[3]))) : iso instanceof Date ? iso : new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/* ───────── Badges ───────── */

export interface Badge {
  label: string;
  tone: Tone;
}

/**
 * The chip on a card or the detail page.
 *   closed → "Closed" · reached → "MOQ reached" · < 24h → "Closes in 14h 22m"
 *   (or a ticking "06:14:52 left" clock) · otherwise "4d 03h left".
 */
export function campaignBadge(
  c: Pick<ShopCampaign, "status" | "deadline" | "moq_target" | "committed_units">,
  now: Date,
  style: "words" | "clock" = "words",
): Badge {
  if (!isOpen(c, now)) return { label: "Closed", tone: "neutral" };
  if (moqReached(c)) return { label: "MOQ reached", tone: "good" };
  const ms = Date.parse(c.deadline) - now.getTime();
  if (ms < DAY_MS) return { label: style === "clock" ? `${clock(ms)} left` : `Closes in ${words(ms)}`, tone: "warn" };
  return { label: `${words(ms)} left`, tone: "info" };
}

/** The right-hand line under a grid card's bar: "8 left" / "open 2d". */
export function cardTail(c: Pick<ShopCampaign, "status" | "deadline" | "moq_target" | "committed_units">, now: Date): { text: string; tone: "good" | "warn" } {
  if (moqReached(c)) {
    const ms = Date.parse(c.deadline) - now.getTime();
    return { text: ms > 0 ? `open ${words(ms).split(" ")[0]}` : "closed", tone: "good" };
  }
  return { text: `${unitsLeft(c)} left`, tone: progressTone(c) };
}

/* ───────── Money ───────── */

export function ghs(value: number, opts: { prefix?: boolean } = {}): string {
  const n = Math.round(value).toLocaleString("en-GH");
  return opts.prefix === false ? n : `GHS ${n}`;
}

/** Delivery fee by region - the backend's settings defaults (Accra 80, elsewhere 150) until it quotes (gap S3). */
/**
 * Delivery ESTIMATE before checkout (the server's quote decides): item size x zone with the
 * built-in prices for a region-only destination - Greater Accra counts as the outskirts,
 * elsewhere the rest of Ghana (as the backend does). Extra-large items are pickup only (0).
 */
const REGION_ESTIMATE: Record<string, [number, number]> = { small: [50, 100], medium: [90, 180], large: [300, 700], xl: [0, 0] };
export function deliveryFee(region: string | null | undefined, size: string | null | undefined = "medium"): number {
  const [accra, rest] = REGION_ESTIMATE[size ?? "medium"] ?? REGION_ESTIMATE.medium!;
  return region && /greater accra|^accra$/i.test(region.trim()) ? accra : rest;
}

/** "Delivery - Accra" / "Delivery - Kumasi" style label. */
export function deliveryLabel(region: string | null | undefined, city?: string | null): string {
  const place = city?.trim() || (region && /greater accra/i.test(region) ? "Accra" : region) || "";
  return place ? `Delivery - ${place}` : "Delivery";
}

export interface LocalQuote {
  band: TierBand | null;
  unitPrice: number;
  subtotal: number;
  delivery: number;
  total: number;
}

/** Display-only preview; the server's quote/charge is authoritative. */
export function localQuote(c: Parameters<typeof tierBands>[0], quantity: number, region: string | null | undefined): LocalQuote {
  const band = currentBand(c);
  const unitPrice = band?.price ?? 0;
  const subtotal = unitPrice * quantity;
  const delivery = deliveryFee(region, (c as { delivery_size?: string }).delivery_size);
  return { band, unitPrice, subtotal, delivery, total: subtotal + delivery };
}

/** Max a buyer may pick: per-buyer cap (default 5), at least 1. */
export function maxQuantity(c: Pick<ShopCampaign, "per_buyer_cap">): number {
  return Math.max(1, c.per_buyer_cap ?? 5);
}

/* ───────── Mobile Money ───────── */

export type MomoProvider = "mtn" | "vod" | "atl";

export const MOMO_PROVIDERS: Record<MomoProvider, string> = {
  mtn: "MTN Mobile Money",
  vod: "Telecel Cash",
  atl: "AirtelTigo Money",
};

/** Network from a Ghana number's prefix. Ported numbers can differ - the picker stays editable. */
export function momoProvider(phone: string): MomoProvider | null {
  const digits = phone.replace(/\D/g, "");
  const national = digits.startsWith("233") ? `0${digits.slice(3)}` : digits.startsWith("0") ? digits : `0${digits}`;
  const prefix = national.slice(0, 3);
  if (["024", "054", "055", "059", "025", "053"].includes(prefix)) return "mtn";
  if (["020", "050"].includes(prefix)) return "vod";
  if (["026", "056", "027", "057"].includes(prefix)) return "atl";
  return null;
}

/** "024 551 7788". */
export function nationalPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const n = digits.startsWith("233") ? `0${digits.slice(3)}` : digits;
  return n.length === 10 ? `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}` : phone;
}
