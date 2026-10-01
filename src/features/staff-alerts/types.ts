/**
 * In-console staff alerts - the bell. Contract proposed in
 * docs/API-GAPS-NOTIFICATIONS-AUDIT.md (N1); not in the OpenAPI schema yet,
 * so these are hand-written. Delete in favour of generated types after
 * `api:sync` once the endpoints land.
 */

export type AlertTone = "good" | "warn" | "bad" | "info" | "neutral";

export interface StaffAlert {
  id: string;
  /** An alert key from My notifications: `moq_action`, `po_overdue`, … */
  kind: string;
  tone: AlertTone;
  /** Rendered server-side at creation: "#2035 reached MOQ - 102/100". */
  title: string;
  body: string;
  target_type: string | null;
  target_id: string | null;
  target_ref: string | null;
  created_at: string;
  read_at: string | null;
}

/** DRF CursorPagination. */
export interface AlertPage {
  next: string | null;
  previous: string | null;
  results: StaffAlert[];
}

export interface AlertSummary {
  unread: number;
  latest_at: string | null;
}

export type AlertFilter = "all" | "unread";
