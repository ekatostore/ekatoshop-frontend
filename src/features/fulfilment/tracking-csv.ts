import { SHIPMENT_STAGES } from "./format";
import type { ShipmentStage } from "./types";

/** One stage update from a forwarder's tracking export. */
export interface TrackingRow {
  code: string;
  stage: ShipmentStage;
  stage_date?: string;
  new_eta?: string;
  note?: string;
}

const STAGE_ALIASES: Record<string, ShipmentStage> = Object.fromEntries(
  SHIPMENT_STAGES.flatMap((s) => [
    [s.value, s.value],
    [s.label.toLowerCase(), s.value],
  ]),
) as Record<string, ShipmentStage>;
Object.assign(STAGE_ALIASES, { "in transit": "in_transit", transit: "in_transit", "out for delivery": "out_for_delivery", arrived: "warehouse" });

/** `code,stage[,date][,eta][,note]` with or without a header row. */
export function parseTracking(text: string): { rows: TrackingRow[]; errors: string[] } {
  const rows: TrackingRow[] = [];
  const errors: string[] = [];
  text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter(Boolean)
    .forEach((line, i) => {
      const [code = "", stageRaw = "", date = "", eta = "", ...rest] = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      if (i === 0 && /^(code|shipment|bl|awb)/i.test(code)) return;
      const stage = STAGE_ALIASES[stageRaw.toLowerCase()];
      if (!code) return errors.push(`Row ${i + 1}: no shipment code`);
      if (!stage) return errors.push(`Row ${i + 1}: unknown stage "${stageRaw}"`);
      if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return errors.push(`Row ${i + 1}: date must be YYYY-MM-DD`);
      rows.push({ code, stage, stage_date: date || undefined, new_eta: eta || undefined, note: rest.join(",") || undefined });
    });
  return { rows, errors };
}

