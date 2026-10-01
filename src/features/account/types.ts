import type { Paginated } from "@/features/shop/types";

export type { Paginated };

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

export interface ReferralOverview {
  referral_code: string;
  credit_earned: string;
  referrals: Record<string, unknown>[];
  /** Friends whose first order was paid (A15). */
  joined_count?: number;
  signed_up_count?: number;
}

export type NotificationChannel = "sms" | "push" | "whatsapp" | "email";

export interface CustomerNotification {
  id: string;
  channel: NotificationChannel;
  subject?: string;
  body?: string;
  status?: string;
  sent_at: string | null;
  created_at: string;
  /** When the buyer read it (S15); null = unread. */
  read_at?: string | null;
}

export type SupportStatus = "open" | "pending" | "resolved";
export type SupportAuthor = "customer" | "staff";

export interface SupportMessage {
  id: string;
  author_type: SupportAuthor;
  author_staff: string | null;
  body: string;
  created_at: string;
}

export interface SupportThread {
  id: string;
  subject: string;
  status: SupportStatus;
  order: string | null;
  messages: SupportMessage[];
  created_at: string;
}
