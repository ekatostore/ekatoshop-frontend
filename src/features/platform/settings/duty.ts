/**
 * Landed-cost example for the Edit duty class dialog: what ₵1,000 CIF becomes.
 * Levies (VAT + NHIL + GETFund) apply to CIF + duty; freight & clearing is a
 * per-₵1,000 estimate until the backend exposes the real allocation. Pure.
 */
export const FREIGHT_SHARE_PER_1000 = 145;

export interface LandedExample {
  duty: number;
  levies: number;
  freight: number;
  landed: number;
}

export function landedExample(cif: number, dutyPct: number, leviesPct: number, includeDuty: boolean, freight = FREIGHT_SHARE_PER_1000): LandedExample {
  const duty = Math.round((cif * dutyPct) / 100);
  const levies = Math.round(((cif + duty) * leviesPct) / 100);
  return { duty, levies, freight, landed: cif + (includeDuty ? duty : 0) + levies + freight };
}
