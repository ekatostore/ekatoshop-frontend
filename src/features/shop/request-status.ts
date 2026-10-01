/**
 * Buyer-facing words for a product request (design: My requests). The API
 * returns the buyer's view of status (S6): sourcing · no_supplier · open
 * (a group buy is live) · closed. Plain module - used by server and client.
 */
type Status = { label: string; tone: string };

const SOURCING: Status = { label: "Sourcing", tone: "bg-callout-warn text-callout-warn-fg" };
const OPEN: Status = { label: "Group buy open", tone: "bg-callout-success text-callout-success-fg" };

export const REQUEST_STATUS: Record<string, Status> = {
  sourcing: SOURCING,
  open: OPEN,
  no_supplier: { label: "No supplier yet", tone: "bg-background-modal text-secondary-text" },
  closed: { label: "Closed", tone: "bg-background-modal text-secondary-text" },
};

export function requestStatus(status: string, hasCampaign: boolean): Status {
  if (hasCampaign && status !== "closed") return OPEN;
  return REQUEST_STATUS[status] ?? SOURCING;
}
