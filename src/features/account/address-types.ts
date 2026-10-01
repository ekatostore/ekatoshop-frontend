/** Customer addresses, payment methods and product requests. */

export interface Address {
  id: string;
  full_name: string;
  phone: string;
  region: string;
  city: string;
  street: string;
  area?: string;
  notes?: string;
  is_default: boolean;
  /** Pre-formatted delivery fee for this address, e.g. "₵ 80". */
  delivery_fee?: string;
  delivery_estimate?: string;
}

export type AddressInput = Omit<Address, "id" | "delivery_fee" | "delivery_estimate">;

export type PaymentProvider = "mtn" | "telecel" | "airteltigo" | "card" | "bank";

export interface PaymentMethod {
  id: string;
  provider: PaymentProvider;
  label: string;
  /** MoMo number or masked card, already formatted for display. */
  detail?: string;
  account_name?: string;
  is_default: boolean;
  is_payout: boolean;
  confirmed: boolean;
}

export const PROVIDER_LABELS: Record<PaymentProvider, string> = {
  mtn: "MTN Mobile Money",
  telecel: "Telecel Cash",
  airteltigo: "AirtelTigo Money",
  card: "Card · Visa / Mastercard",
  bank: "Bank transfer",
};

export type RequestStatus = "sourcing" | "opened" | "no_supplier" | "closed";

export interface ProductRequest {
  id: string;
  product: string;
  link?: string;
  /** Pre-formatted willing-to-pay price. */
  target_price?: string;
  quantity: number;
  status: RequestStatus;
  people_asking: number;
  requested_at: string;
  /** Set once a campaign opens for it. */
  campaign_id?: string;
}
