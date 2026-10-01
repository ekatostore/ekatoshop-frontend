import { format, parseISO } from "date-fns";

import { currentBand, shortCode } from "@/features/ops-campaigns/metrics";
import type { CampaignAdmin } from "@/features/ops-campaigns/types";

import type { CampaignHistoryRow } from "./components/product-editor";

/** "#2041 · live   80/100 · T2" · "#1922 · succeeded Jul   118/100 · T3" · "#1840 · failed May   44/120". */
export function historyRow(c: CampaignAdmin): CampaignHistoryRow {
  const band = currentBand(c);
  const units = `${c.committed_units}/${c.moq_target}`;
  const month = format(parseISO(c.deadline), "MMM");
  switch (c.status) {
    case "live":
    case "closing":
      return { id: c.id, code: shortCode(c.code), label: "live", figure: band ? `${units} · T${band.index}` : units, tone: "ink" };
    case "target_met":
      return { id: c.id, code: shortCode(c.code), label: `succeeded ${month}`, figure: band ? `${units} · T${band.index}` : units, tone: "good" };
    case "failed":
      return { id: c.id, code: shortCode(c.code), label: `failed ${month}`, figure: units, tone: "bad" };
    case "cancelled":
      return { id: c.id, code: shortCode(c.code), label: `cancelled ${month}`, figure: units, tone: "bad" };
    default:
      return { id: c.id, code: shortCode(c.code), label: "draft", figure: units, tone: "ink" };
  }
}

