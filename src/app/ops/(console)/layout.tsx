import type { ReactNode } from "react";

import { demandCounts } from "@/features/ops-requests/queries";
import { can, visibleAreas } from "@/features/auth/permissions";
import { requireStaffMe } from "@/features/auth/staff-session";
import { OpsShell } from "@/features/ops/components/ops-shell";
import type { OpsNavCounts } from "@/features/ops/nav";
import { supportUnreadCount } from "@/features/ops-support/queries";
import { getCampaignFunnel, getOperations } from "@/features/platform/queries";
import { moqQueueCount } from "@/features/fulfilment/moq";
import { TwoFactorGate } from "@/features/ops/components/two-factor-gate";

/**
 * Console shell. `requireStaffMe` is the session gate (→ /ops/session-expired
 * on a dead cookie); per-area access is each page's `guardArea`. Only
 * serializable data crosses into the client shell.
 *
 * The sidebar attention badges (MOQ actions, failed queue, refunds, shipments)
 * are resolved here so every console screen shows the same counts. They are
 * best-effort: a failing summary endpoint must not take the shell down.
 */
export default async function OpsConsoleLayout({ children }: { children: ReactNode }) {
  const me = await requireStaffMe();
  // Until two-step verification is on, the API refuses Ops data - skip the counts.
  const gated = Boolean(me.two_factor_required);

  const [ops, camp, supportUnread, requests, moqQueue] = await Promise.all([
    !gated && can(me, "orders_customers", "view") ? getOperations().catch(() => null) : Promise.resolve(null),
    !gated && can(me, "campaigns", "view") ? getCampaignFunnel().catch(() => null) : Promise.resolve(null),
    !gated && can(me, "messaging", "view") ? supportUnreadCount() : Promise.resolve(undefined),
    !gated && can(me, "campaigns", "view") ? demandCounts() : Promise.resolve(null),
    !gated && can(me, "campaigns", "view") ? moqQueueCount() : Promise.resolve(null),
  ]);

  const counts: OpsNavCounts = {
    openRefunds: ops?.open_refunds ?? undefined,
    inTransit: ops?.shipments_in_transit ?? undefined,
    // Same rules as the MOQ actions page (reached, no PO yet, paid orders waiting) - not just "target met".
    moqReached: moqQueue || undefined,
    failedCampaigns: camp?.by_status?.failed ?? undefined,
    supportUnread: supportUnread || undefined,
    productRequests: requests?.active || undefined,
  };

  return (
    <OpsShell
      name={me.full_name || me.email}
      avatarUrl={me.avatar_url ?? null}
      subtitle={me.role ?? (me.is_superuser ? "Owner" : undefined)}
      areas={visibleAreas(me)}
      isSuperuser={me.is_superuser}
      counts={counts}
    >
      <TwoFactorGate required={gated} />
      {children}
    </OpsShell>
  );
}
