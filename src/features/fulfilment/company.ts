/**
 * Buyer details printed on purchase orders. There is no company-profile
 * setting in the API yet (see docs/API-GAPS-FINANCE.md), so these come from
 * public env vars with the design's values as the fallback.
 */
export const COMPANY = {
  name: process.env.NEXT_PUBLIC_COMPANY_NAME ?? "Ekatostore Ltd",
  address: process.env.NEXT_PUBLIC_COMPANY_ADDRESS ?? "14 Spintex Road, Accra, Ghana",
  tin: process.env.NEXT_PUBLIC_COMPANY_TIN ?? "C0012948810",
  email: process.env.NEXT_PUBLIC_COMPANY_EMAIL ?? "ops@ekatostore.co",
};

/** Footer printed on every PO. */
export const PO_FOOTER =
  "Goods are purchased against confirmed customer pre-orders. Quantity may not be substituted. Inspection report required before balance payment.";
