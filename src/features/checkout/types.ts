/**
 * Checkout types, mirroring the `Checkout` request and `CheckoutResponse` from
 * the contract. Money stays a decimal string; the authoritative total comes
 * back on the order, never computed here.
 */

export type PaymentChannel = "mobile_money" | "bank" | "card_hosted";

/** Free-form `ship_to` object. We settle on this shape; the backend stores it
 *  as JSON, so shape stability is our concern, not the API's. */
// A `type` (not `interface`): the schema types `ship_to` as a free-form JSON
// object ({ [key: string]: unknown }), and TS only assigns object *type aliases*
// - not interfaces - to an index signature.
export type ShipTo =
  | {
      recipient_name: string;
      phone: string;
      address: string;
      city: string;
      region: string;
      notes?: string;
    }
  // Collect from the warehouse (free): who's collecting; the server fills in the place.
  | { pickup: true; recipient_name: string; phone: string; notes?: string };

export interface CheckoutOrder {
  id: string;
  code: string;
  status: string;
  quantity: number;
  total_amount: string;
  wallet_applied: string;  /** 30-minute price hold (S2). */
  price_held_until?: string | null;
}

export interface CheckoutPayment {
  reference: string | null;
  access_code: string | null;
  /** Redirect the buyer here to pay. Null when wallet covered the order. */
  authorization_url: string | null;
  /** "pending" | "succeeded" (wallet-covered) | "failed". */
  status: string;
  /** Paystack Charge API state for MoMo (S4): pay_offline | send_otp | … */
  charge_status?: string | null;
  display_text?: string | null;
  expires_at?: string | null;
  /** Pay with Transfer details (S12). */
  transfer?: { bank: string; account_name: string; account_number: string; amount: string | number; expires_at: string } | null;
}

export interface CheckoutResult {
  order: CheckoutOrder;
  payment: CheckoutPayment;
}

export interface WalletTxn {
  posted_at: string;
  description: string;
  debit: string;
  credit: string;
}

export interface Wallet {
  balance: string;
  transactions: WalletTxn[];
}

/** Escrow states that mean the money is in - i.e. the buyer is in the group. */
export const PAID_ESCROW = new Set(["held", "released"]);

export const GHANA_REGIONS = [
  "Greater Accra",
  "Ashanti",
  "Western",
  "Western North",
  "Central",
  "Eastern",
  "Volta",
  "Oti",
  "Northern",
  "North East",
  "Savannah",
  "Upper East",
  "Upper West",
  "Bono",
  "Bono East",
  "Ahafo",
] as const;
