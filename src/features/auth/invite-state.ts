/**
 * What an invite's status means for the invite page. The backend stores
 * "invited" (open), "accepted" and "expired"; its preview only answers for an
 * open invite (used or expired ones are a 404), but anything unexpected is
 * treated as closed rather than offered the form.
 */
export type InviteState = "open" | "accepted" | "closed";

export function inviteState(status: string | null | undefined): InviteState {
  if (status === "invited") return "open";
  if (status === "accepted") return "accepted";
  return "closed";
}
