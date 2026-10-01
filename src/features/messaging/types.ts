import type { Paginated } from "@/features/shop/types";

export type { Paginated };

export type TranslationChannel = "sms" | "push" | "whatsapp" | "email";

export interface TemplateTranslation {
  id: string;
  template: string;
  language: string;
  /**
   * One body per language + channel (decision, design pass 3). Rows without a
   * channel predate that and serve as the language's shared wording.
   * Requested field - the generated schema doesn't have it yet.
   */
  channel?: TranslationChannel | null;
  subject?: string;
  body: string;
}

export interface MessageTemplate {
  id: string;
  key: string;
  name: string;
  trigger_event?: string;
  channels?: string[];
  state?: "active" | "draft";
  translations: TemplateTranslation[];
  created_at?: string;
  /** Requested: messages sent from this template in the last 30 days. */
  sent_30d?: number;
}

export type LogChannel = "sms" | "push" | "whatsapp" | "email";
export type LogStatus = "queued" | "sent" | "failed" | "skipped";

export interface NotificationLog {
  id: string;
  recipient?: string;
  channel: LogChannel;
  subject?: string;
  status?: LogStatus;
  cost?: string;
  segments?: number;
  sent_at?: string | null;
  created_at: string;
}

export interface LogQuery {
  page?: number;
  channel?: LogChannel;
  status?: LogStatus;
}
