/** Spec sheet ⇄ the product's `specs` JSON object. Pure. */

export interface SpecRow {
  key: number;
  label: string;
  value: string;
}

export function specsToRows(specs: Record<string, unknown> | undefined | null): SpecRow[] {
  return Object.entries(specs ?? {}).map(([label, value], i) => ({
    key: i + 1,
    label,
    value: typeof value === "string" ? value : value == null ? "" : JSON.stringify(value),
  }));
}

/** Blank labels are dropped; a repeated label keeps the last value. */
export function rowsToSpecs(rows: SpecRow[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const row of rows) {
    const label = row.label.trim();
    if (label) out[label] = row.value.trim();
  }
  return out;
}
