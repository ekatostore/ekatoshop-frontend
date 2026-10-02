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

/** The three steps a request moves through, for the tracker on each card. */
export const REQUEST_STEPS = ["Requested", "Sourcing", "Group buy open"] as const;

export type StepState = "done" | "current" | "waiting" | "stalled" | "off";

/** Each step's state: open = all done; no_supplier = stalled at step 2; closed = greyed out. */
export function requestSteps(status: string, hasCampaign: boolean): StepState[] {
  if (status === "closed") return ["done", "off", "off"];
  if (hasCampaign || status === "open") return ["done", "done", "done"];
  if (status === "no_supplier") return ["done", "stalled", "waiting"];
  return ["done", "current", "waiting"];
}

/** One plain sentence for where the request stands. */
export function requestHint(status: string, hasCampaign: boolean, keptUntil: string | null): string {
  if (status === "closed") return "This request has closed.";
  if (hasCampaign || status === "open") return "A group buy is open for this. Join before it closes to get the group price.";
  if (status === "no_supplier") {
    return keptUntil ? `We haven’t found a supplier yet, but we’ll keep looking until ${keptUntil}.` : "We haven’t found a supplier yet, but we’re still looking.";
  }
  return keptUntil
    ? `We’re looking for a supplier and will text you when a group buy opens. Kept until ${keptUntil}.`
    : "We’re looking for a supplier and will text you when a group buy opens.";
}

/** "apple.com" from a pasted product link (null if it isn't a web address). */
export function linkHost(link: string | null | undefined): string | null {
  if (!link) return null;
  try {
    const u = new URL(link);
    return u.protocol === "http:" || u.protocol === "https:" ? u.hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
}
