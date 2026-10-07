import type { Searchable } from "./support-view";

/**
 * Help content (D10: lives in the frontend for now). Rows either open a flow
 * (the thing you actually need to do) or an article. Answers state only how
 * Ekatostore works: held payments, locked tier prices, automatic refunds to
 * the paying method, duty included, delivery shown at checkout.
 */

export interface HelpItem extends Searchable {
  id: string;
  title: string;
  href: string;
}

export interface HelpArticle {
  slug: string;
  title: string;
  summary: string;
  body: string[];
  related: Array<{ label: string; href: string }>;
}

export const ARTICLES: HelpArticle[] = [
  {
    slug: "group-target",
    title: "What is a group target (MOQ)?",
    summary: "The number of units a factory needs before it will take the order.",
    body: [
      "Factories sell at their best prices only in bulk. The smallest order they accept is the minimum order quantity, or MOQ. Every group buy shows its target: the MOQ we need to reach before we can place the order.",
      "When enough people join before the deadline, we place one order with the factory. If the target isn’t reached by the deadline, the group is cancelled and everyone is refunded in full, automatically, to the method they paid with.",
      "Until the target is met you can cancel for free. Once it’s met, the factory order goes out and cancelling closes.",
    ],
    related: [
      { label: "How price tiers lock", href: "/support/help/price-tiers" },
      { label: "Browse live group buys", href: "/live" },
    ],
  },
  {
    slug: "price-tiers",
    title: "How price tiers lock",
    summary: "The price when you join is the price you pay.",
    body: [
      "Many group buys have price tiers: the more units the group commits to, the lower the price for people who join after that point.",
      "The tier price at the moment you join is locked for you. If the group later grows into a cheaper tier, your price doesn’t change, and if it never gets there, your price doesn’t change either. You always know exactly what you’ll pay.",
      "Each group buy shows its tiers and how many more people are needed for the next one, so you can decide when to join.",
    ],
    related: [
      { label: "What if I join at a higher tier?", href: "/support/help/higher-tier" },
      { label: "What is a group target (MOQ)?", href: "/support/help/group-target" },
    ],
  },
  {
    slug: "why-pay-upfront",
    title: "Why pay upfront?",
    summary: "So the order can go to the factory the day the group fills.",
    body: [
      "A factory needs the whole order paid before it produces anything. Paying when you join means the moment the group reaches its target, we can place the order without waiting on anyone.",
      "Your payment is held, not spent, while the group fills. Nobody is paid until the target is met. If it isn’t met by the deadline, you get the full amount back to the MoMo wallet or card you paid with, automatically.",
    ],
    related: [{ label: "Refund policy in full", href: "/refund-policy" }],
  },
  {
    slug: "higher-tier",
    title: "What if I join at a higher tier?",
    summary: "You keep the price you joined at.",
    body: [
      "If you join while the price is at a higher tier and the group later reaches a cheaper one, your price stays the one you locked when you joined. Later tiers don’t change an order that’s already placed.",
      "That works both ways: your price is guaranteed even if fewer people join after you.",
    ],
    related: [{ label: "How price tiers lock", href: "/support/help/price-tiers" }],
  },
  {
    slug: "import-duty",
    title: "Who pays the import duty?",
    summary: "It’s already in the price you see.",
    body: [
      "Import duty and clearing at Tema are included in every group-buy price. There’s nothing to pay at the port and nothing extra when it’s delivered.",
      "The only other cost is delivery to your address. It’s shown at checkout, before you pay, so the total you pay is the total.",
    ],
    related: [{ label: "Where is my delivery?", href: "/support/pick?for=tracking" }],
  },
  {
    slug: "collect",
    title: "Can I collect instead of delivery?",
    summary: "Orders are delivered to the address you choose.",
    body: [
      "Every order is delivered to the address you choose at checkout, and you can change it from your order until it leaves our Accra warehouse.",
      "If collecting would suit you better, message us before your order ships and we’ll tell you what’s possible for it.",
    ],
    related: [
      { label: "Change my delivery address", href: "/support/pick?for=address" },
      { label: "Message support", href: "/support/new?topic=delivery" },
    ],
  },
];

export const articleBySlug = (slug: string) => ARTICLES.find((a) => a.slug === slug) ?? null;
const articleItem = (slug: string, keywords: string[]): HelpItem => {
  const a = articleBySlug(slug);
  if (!a) throw new Error(`Unknown help article ${slug}`);
  return { id: slug, title: a.title, href: `/support/help/${slug}`, summary: a.summary, keywords };
};

export const HELP_SECTIONS: Array<{ title: string; items: HelpItem[] }> = [
  {
    title: "About an order",
    items: [
      { id: "delivery", title: "Where is my delivery?", href: "/support/pick?for=tracking", summary: "Follow your order from the factory to your door.", keywords: ["tracking", "track", "shipment", "parcel", "package", "late", "arrive", "when"] },
      { id: "refund", title: "My refund hasn’t arrived", href: "/account/refunds", summary: "See where each refund is and fix a failed one.", keywords: ["refund", "money", "momo", "late", "failed", "payout", "back"] },
      { id: "address", title: "Change my delivery address", href: "/support/pick?for=address", summary: "Move a delivery before it leaves our warehouse.", keywords: ["address", "move", "location", "deliver", "wrong"] },
      { id: "damaged", title: "The item arrived damaged", href: "/support/pick?for=damaged", summary: "Report it with photos for a replacement or refund.", keywords: ["broken", "damage", "faulty", "wrong", "replace", "replacement", "return"] },
      { id: "scam", title: "Someone asked me to pay outside the app", href: "/support/new?topic=scam", summary: "We never ask you to send money to a personal number. Tell us and we will act on it." },
    ],
  },
  {
    title: "How group buying works",
    items: [
      articleItem("group-target", ["moq", "minimum", "target", "fill", "deadline"]),
      articleItem("price-tiers", ["tier", "price", "lock", "cheaper"]),
      { id: "refund-policy", title: "Refund policy in full", href: "/refund-policy", summary: "Cancellation, refunds and damaged items.", keywords: ["refund", "cancel", "policy", "return"] },
    ],
  },
];

/** The "Common questions" card on How it works. */
export const COMMON_QUESTIONS: HelpItem[] = [
  articleItem("why-pay-upfront", ["upfront", "pay", "held", "escrow"]),
  articleItem("higher-tier", ["tier", "price", "higher"]),
  articleItem("import-duty", ["duty", "customs", "tax", "clearing", "fee"]),
  articleItem("collect", ["collect", "pickup", "pick", "delivery"]),
];

export const ALL_HELP: HelpItem[] = [...HELP_SECTIONS.flatMap((s) => s.items), ...COMMON_QUESTIONS];

/** Conversation topics for "Message us". */
export const TOPICS = [
  { key: "delivery", label: "Delivery" },
  { key: "refund", label: "Refund" },
  { key: "address", label: "Address" },
  { key: "damaged", label: "Damaged item" },
  { key: "payment", label: "Payment" },
  { key: "other", label: "Something else" },
  { key: "scam", label: "Report a scam" },
] as const;
export type TopicKey = (typeof TOPICS)[number]["key"];

/** "Refund for KG-09944", "Address change KG-10201" (as in the designs). */
export function ticketSubject(topic: TopicKey, orderCode: string | null, body: string): string {
  if (orderCode) {
    const label = { delivery: "Delivery for", refund: "Refund for", address: "Address change", damaged: "Damaged item", payment: "Payment for", other: "Question about", scam: "Scam report" }[topic];
    return `${label} ${orderCode}`;
  }
  const text = body.trim().replace(/\s+/g, " ");
  return text.length > 60 ? `${text.slice(0, 57)}…` : text || "Question";
}
