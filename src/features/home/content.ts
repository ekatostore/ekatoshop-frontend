import type { BoardRow, GlyphName } from "./board";
import type { LadderTier } from "./ladder";

/**
 * Every word and number on the homepage; components only lay it out.
 * Product facts describe how Ekatostore works: held payments, free cancel
 * before the target, automatic refunds to the paying method, duty included,
 * MoMo / card via Paystack, stage-by-stage tracking.
 *
 * `board.rows` and the bento example are illustrative and the UI labels them
 * "Example data". ⚠ `voices.figures` and `voices.quotes` are SAMPLE
 * placeholders: replace with real figures and real, consented quotes before
 * launch, or leave the arrays empty and those blocks don't render.
 */

type Link = { label: string; href: string };

export interface HomeContent {
  hero: { status: string; headline: [string, string]; lead: string; primary: Link; search: string; payments: { label: string; methods: string[] } };
  categories: { label: string; heading: string; lead: string; items: Array<{ glyph: GlyphName; name: string; note: string; href: string }> };
  board: { url: string; rows: BoardRow[]; footnote: [string, string] };
  steps: { label: string; heading: string; lead: string; items: Array<{ title: string; body: string }>; fallback: { title: string; body: string } };
  bento: {
    label: string;
    heading: string;
    lead: string;
    ladder: { title: string; body: string; product: string; shopPrice: number; target: number; tiers: LadderTier[]; max: number; start: number };
    held: { title: string; body: string };
    duty: { title: string; body: string };
    track: { title: string; body: string };
    refund: { title: string; body: string };
  };
  compare: { label: string; heading: string; lead: string; columns: [string, string, string]; rows: Array<{ label: string; values: [string, string, string] }> };
  voices: { label: string; heading: string; figures: Array<{ value: string; label: string }>; quotes: Array<{ quote: string; name: string; place: string; bought: string }> };
  faq: { label: string; heading: string; lead: string; items: Array<{ q: string; a: string }> };
  closing: { heading: string; body: string; primary: Link; secondary: Link };
}

const laptopTiers: LadderTier[] = [
  { from: 0, price: 4900 },
  { from: 60, price: 4250 },
  { from: 120, price: 3890 },
];

export const HOME: HomeContent = {
  hero: {
    status: "Payments held until every group fills",
    headline: ["Buy together.", "Pay import prices."],
    lead: "Join a group buy for laptops, appliances and more, ordered in bulk from the factory and delivered to your door in Ghana. If the group doesn’t fill, every cedi comes back.",
    primary: { label: "Browse live group buys", href: "/live" },
    search: "Search products",
    payments: { label: "Payments by Paystack", methods: ["MTN MoMo", "Telecel Cash", "AirtelTigo Money", "Visa", "Mastercard"] },
  },
  // Match these to the catalogue's real categories when you wire them up.
  categories: {
    label: "Categories",
    heading: "What people buy together.",
    lead: "Things worth importing: priced high in shops, cheap at the factory, and too big to order one at a time.",
    items: [
      { glyph: "laptop", name: "Laptops", note: "For work and school", href: "/browse" },
      { glyph: "ac", name: "Cooling", note: "ACs and standing fans", href: "/browse" },
      { glyph: "freezer", name: "Appliances", note: "Freezers and fridges", href: "/browse" },
      { glyph: "solar", name: "Power", note: "Solar kits and inverters", href: "/browse" },
      { glyph: "chair", name: "Furniture", note: "Office and home", href: "/browse" },
      { glyph: "microwave", name: "Kitchen", note: "Microwaves and cookers", href: "/browse" },
    ],
  },
  board: {
    url: "ekatostore.com/live",
    footnote: ["Example data", "Prices in GHS, duty included"],
    rows: [
      { id: "2041", name: "14-inch laptop", glyph: "laptop", spec: "Core i5 · 8 GB · 512 GB", category: "Laptops", shopPrice: 5600, committed: 78, target: 100, closesInHours: 14, tiers: laptopTiers },
      { id: "2038", name: "Split air conditioner", glyph: "ac", spec: "1.5 HP · inverter", category: "Cooling", shopPrice: 4100, committed: 112, target: 120, closesInHours: 50, tiers: [{ from: 0, price: 3450 }, { from: 80, price: 3150 }, { from: 150, price: 2990 }] },
      { id: "2033", name: "Chest deep freezer", glyph: "freezer", spec: "200 L · A+", category: "Appliances", shopPrice: 3050, committed: 64, target: 60, closesInHours: 30, tiers: [{ from: 0, price: 2600 }, { from: 50, price: 2380 }, { from: 100, price: 2250 }] },
      { id: "2029", name: "Solar generator kit", glyph: "solar", spec: "1 kWh · 2 panels", category: "Power", shopPrice: 7800, committed: 21, target: 80, closesInHours: 140, tiers: [{ from: 0, price: 6400 }, { from: 40, price: 5900 }, { from: 90, price: 5600 }] },
      { id: "2026", name: "Mesh office chair", glyph: "chair", spec: "Lumbar · 3D arms", category: "Furniture", shopPrice: 980, committed: 188, target: 150, closesInHours: 9, tiers: [{ from: 0, price: 790 }, { from: 100, price: 690 }, { from: 200, price: 640 }] },
      { id: "2024", name: "Microwave oven", glyph: "microwave", spec: "25 L · grill", category: "Kitchen", shopPrice: 1150, committed: 37, target: 50, closesInHours: 11, tiers: [{ from: 0, price: 920 }, { from: 40, price: 840 }, { from: 80, price: 790 }] },
    ],
  },
  steps: {
    label: "How it works",
    heading: "One bulk order, shared by everyone who joins.",
    lead: "Factories sell cheaply in bulk. A group buy gets you that bulk price without buying a container load yourself.",
    items: [
      { title: "Join and pay", body: "Pick a group buy and pay by MoMo or card. The money is held, not spent." },
      { title: "The group fills", body: "When enough people join, one bulk order goes to the factory. Until then you can cancel for free." },
      { title: "Shipped to Tema", body: "It travels by sea and clears customs. Duty is already in your price." },
      { title: "Delivered to you", body: "We bring it to your address. Every stage shows up in your order." },
    ],
    fallback: { title: "If the group doesn’t fill", body: "The order is cancelled and your payment goes back to the MoMo wallet or card you paid with, automatically." },
  },
  bento: {
    label: "Why it works",
    heading: "The price drops. The risk doesn’t land on you.",
    lead: "Everything that makes importing hard (minimum orders, duty, clearing, trust) is handled once, for the whole group.",
    ladder: {
      title: "Prices step down as the group grows",
      body: "Each product has price tiers. You pay the tier that’s live when you join.",
      product: "14-inch laptop, Core i5",
      shopPrice: 5600,
      target: 40,
      tiers: laptopTiers,
      max: 150,
      start: 84,
    },
    held: { title: "Held, not spent", body: "Nobody is paid until the group reaches its target." },
    duty: { title: "No surprises at the door", body: "Duty and clearing are in the price. Delivery is shown before you pay." },
    track: { title: "Every stage, in your order", body: "From the factory to Tema to your door." },
    refund: { title: "Refunds that happen on their own", body: "A group that misses its target refunds everyone to the method they paid with." },
  },
  compare: {
    label: "Compare",
    heading: "Three ways to buy the same laptop.",
    lead: "Group buying sits between the shop and importing it yourself: factory pricing, without the minimum order or the port.",
    columns: ["In a shop", "Importing yourself", "Ekatostore group buy"],
    rows: [
      { label: "Price", values: ["Retail, with several margins added", "Factory price", "Factory price, shared by the group"] },
      { label: "Minimum order", values: ["One", "Often dozens of units", "One"] },
      { label: "Duty and clearing", values: ["In the price", "You pay and clear at Tema", "In the price"] },
      { label: "How you pay", values: ["Cash, MoMo or card", "Transfer to a supplier abroad", "MoMo or card, held until the group fills"] },
      { label: "If it falls through", values: ["Depends on the shop", "Your money is at risk", "Automatic full refund"] },
      { label: "Tracking", values: ["Not needed", "Chasing an agent", "Every stage in your order"] },
    ],
  },
  voices: {
    label: "Buyers",
    heading: "What people say after their first group buy.",
    // SAMPLE - replace before launch (see the note at the top of this file).
    figures: [
      { value: "₵1.4M", label: "saved against shop prices" },
      { value: "91%", label: "of group buys reached their target" },
      { value: "3,200+", label: "orders delivered" },
    ],
    // SAMPLE - replace with real, consented quotes before launch.
    quotes: [
      { quote: "I watched the laptop group fill up over a week. It came to Madina for less than the shops at Circle wanted.", name: "Akosua", place: "Madina", bought: "Laptop" },
      { quote: "My first group didn’t fill. The MoMo refund came back without me calling anybody, so I joined the next one.", name: "Kwame", place: "Tema", bought: "Air conditioner" },
      { quote: "No duty surprise and no running to the port. It showed up at the shop.", name: "Esi", place: "Kasoa", bought: "Deep freezer" },
    ],
  },
  faq: {
    label: "FAQ",
    heading: "Questions people ask first.",
    lead: "Something else? Ask us from Help & support.",
    items: [
      { q: "What happens if the group doesn’t fill?", a: "The order is cancelled and your full payment goes back to the MoMo wallet or card you paid with. It happens automatically, and you’ll get an SMS when it’s sent." },
      { q: "Will I pay anything extra when it arrives?", a: "No. Import duty and clearing are included in the price you see. Delivery to your address is added at checkout, before you pay." },
      { q: "Can I change my mind after joining?", a: "Yes, for free, while the group is still short of its target. Once the target is met the factory order goes out, so cancelling closes." },
      { q: "How long does delivery take?", a: "Every group buy shows its expected delivery window before you join. After it fills, you can follow each stage: the factory, the ship, customs at Tema and delivery." },
      { q: "Is my money safe while I wait?", a: "Your payment is held and isn’t released to anyone until the group reaches its target. Card and MoMo payments are processed by Paystack." },
    ],
  },
  closing: {
    heading: "See what’s filling right now.",
    body: "Joining takes a minute, and you can cancel for free until the group is full.",
    primary: { label: "Browse live group buys", href: "/live" },
    secondary: { label: "Create an account", href: "/signup" },
  },
};
