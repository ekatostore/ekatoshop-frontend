/**
 * The company as documents print it. The real values live in the backend's
 * company profile (Settings -> All settings -> Company profile; read with
 * getCompanyProfile() in company-profile.ts). These are only the fallback if
 * that can't be read - deliberately blank, never invented: a receipt or PO
 * must not show an address or TIN that isn't the business's.
 */
export const COMPANY = {
  name: process.env.NEXT_PUBLIC_COMPANY_NAME || "Ekatostore",
  address: process.env.NEXT_PUBLIC_COMPANY_ADDRESS || "",
  tin: process.env.NEXT_PUBLIC_COMPANY_TIN || "",
  email: process.env.NEXT_PUBLIC_COMPANY_EMAIL || "",
};

/** Footer printed on every PO. */
export const PO_FOOTER =
  "Goods are purchased against confirmed customer pre-orders. Quantity may not be substituted. Inspection report required before balance payment.";
