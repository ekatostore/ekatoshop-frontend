/**
 * Landing page copy. Plain words, the buyer's point of view, one job per line.
 *
 * Note: `stories.quotes` are sample quotes carried over from the old homepage.
 * They're shown everywhere (by decision); swap in real buyer quotes, with their
 * permission, when you have them.
 */

export const LANDING = {
  hero: {
    title: "Buy together. Pay import prices.",
    lead: "Join a group buy for laptops, appliances and more. Your money is held until the group fills, duty is already in the price, and if the group doesn’t fill you’re refunded automatically.",
    primary: { label: "Browse live group buys", href: "/live" },
    secondary: { label: "How it works", href: "#how-it-works" },
    payments:
      "Pay with MTN MoMo, Telecel Cash, AirtelTigo Money or card. Payments are processed by Paystack.",
  },
  live: {
    title: "Live group buys",
    lead: "Join before the deadline. A group that doesn’t fill costs you nothing.",
    all: "See all live group buys",
  },
  how: {
    title: "How a group buy works",
    lead: "One bulk order to the factory instead of hundreds of small ones. That’s where the saving comes from.",
    steps: [
      {
        title: "Join and pay",
        body: "Pick a group buy and pay by MoMo or card. The money is held, not spent.",
      },
      {
        title: "The group fills",
        body: "When enough people join, one bulk order goes to the factory. Until then you can cancel for free.",
      },
      {
        title: "Shipped to Tema",
        body: "It travels by sea and clears customs. Duty is already in your price.",
      },
      {
        title: "Delivered to you",
        body: "We bring it to your address. Every stage shows up in your order.",
      },
    ],
    refund: {
      title: "If the group doesn’t fill",
      body: "The order is cancelled and your payment goes back to the MoMo wallet or card you paid with, automatically. No forms, no calls.",
    },
  },
  cheaper: {
    title: "The more people join, the less everyone pays",
    lead: "Each group buy has price tiers. The more units the group commits, the lower the tier - and the price that’s live when you join is locked for your order.",
    ladderLabel: "People in the group",
    compareTitle: "Group price against shop price",
    compareNote:
      "Shop prices are what the same model costs in Accra shops, checked when the group buy opened.",
  },
  guarantees: {
    title: "What you can count on",
    items: [
      {
        icon: "lock",
        title: "Held, not spent",
        body: "Your payment is held until the group reaches its target. Nobody is paid before then.",
      },
      {
        icon: "receipt",
        title: "No surprises at the door",
        body: "Duty and clearing are in the price. The delivery fee is shown before you pay.",
      },
      {
        icon: "route",
        title: "Tracked from the factory",
        body: "Factory, sea, Tema, warehouse, your door. Every stage appears in your order.",
      },
      {
        icon: "refund",
        title: "Refunds that happen on their own",
        body: "A group that misses its target refunds everyone to the method they paid with.",
      },
    ],
  },
  stories: {
    title: "From people who’ve bought this way",
    quotes: [
      {
        quote:
          "I watched the laptop group fill up over a week. It came to Madina for less than the shops at Circle wanted.",
        name: "Kofi Amoafo.",
        place: "Madina",
        bought: "14-inch laptop",
      },
      {
        quote:
          "My first group didn’t fill. The MoMo refund came back without me calling anybody, so I joined the next one.",
        name: "Mr. Koomson.",
        place: "Kumasi",
        bought: "Chest freezer",
      },
      {
        quote: "No duty surprise and no running to the port. It showed up at the shop.",
        name: "Auntie Lydia.",
        place: "Tema",
        bought: "Split air conditioner",
      },
    ],
  },
  faq: {
    title: "Questions people ask first",
    items: [
      {
        q: "What happens if the group doesn’t fill?",
        a: "The group buy is cancelled and everyone is refunded automatically to the MoMo wallet or card they paid with. You don’t need to ask.",
      },
      {
        q: "Will I pay anything extra when it arrives?",
        a: "No. Duty and clearing are already in the price, and the delivery fee is shown before you pay.",
      },
      {
        q: "Can I change my mind after joining?",
        a: "Yes. You can cancel for free until the group reaches its target. After that the bulk order is placed with the factory.",
      },
      {
        q: "How long does delivery take?",
        a: "Most group buys arrive 5 to 8 weeks after the group fills. Each group buy shows its own estimate, and your order shows every stage.",
      },
      {
        q: "Is my money safe while I wait?",
        a: "Your payment is held and not spent until the group reaches its target. Payments are processed by Paystack.",
      },
    ],
  },
  closing: {
    title: "Can’t find what you need? Ask for it.",
    body: "Tell us the product. When enough people ask for the same thing, we open a group buy and let everyone who asked know.",
    primary: { label: "Browse live group buys", href: "/live" },
    secondary: { label: "Request a product", href: "/requests/new" },
  },
} as const;

/** Shown only when no group buy is live, clearly labelled as an example. */
export const EXAMPLE_TICKET = {
  code: "Example",
  title: "14-inch laptop",
  spec: "Core i5, 8 GB, 512 GB",
  committed: 78,
  target: 100,
  buyers: 41,
  tiers: [
    { min: 1, max: 49, price: 4600 },
    { min: 50, max: 99, price: 4250 },
    { min: 100, max: null, price: 3950 },
  ],
  shopPrice: 5600,
} as const;
