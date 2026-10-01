/**
 * Bulk import wizard (wireframe 39): parse any CSV, map its columns to
 * product fields, classify each row (create / update / error), and build the
 * normalised file uploaded to POST platform/import/catalog/. Pure.
 */

export type ImportTarget = "sku" | "title" | "category" | "supplier" | "supplier_cost_cny" | "landed" | "warranty" | "ignore";

export const TARGETS: { value: ImportTarget; label: string }[] = [
  { value: "sku", label: "SKU" },
  { value: "title", label: "Product name" },
  { value: "category", label: "Category" },
  { value: "supplier", label: "Supplier" },
  { value: "supplier_cost_cny", label: "Supplier cost ¥" },
  { value: "landed", label: "Landed cost ₵" },
  { value: "warranty", label: "Warranty" },
  { value: "ignore", label: "Ignore" },
];

const ALIASES: Record<Exclude<ImportTarget, "ignore">, RegExp> = {
  sku: /^(sku|sku_?code|item_?code|code|product_?code|model)$/i,
  title: /^(title|name|product|product_?name|title_?en|description)$/i,
  category: /^(category|cat|category_?name)$/i,
  supplier: /^(supplier|vendor|factory|default_?supplier)$/i,
  supplier_cost_cny: /^(fob|fob_?cny|cost_?cny|unit_?cost|price_?cny|cny|supplier_?cost)$/i,
  landed: /^(landed|landed_?cost|landed_?ghs|landed_?cost_?last)$/i,
  warranty: /^(warranty|warranty_?note|guarantee)$/i,
};

export interface ParsedCsv {
  headers: string[];
  rows: string[][];
}

export function splitRow(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === "," || ch === ";" || ch === "\t") {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

export function parseCsv(text: string): ParsedCsv {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const headers = lines[0] ? splitRow(lines[0]) : [];
  return { headers, rows: lines.slice(1).map(splitRow) };
}

/** Best guess per column; each target is used once (later duplicates → ignore). */
export function guessMapping(headers: string[]): ImportTarget[] {
  const used = new Set<ImportTarget>();
  return headers.map((h) => {
    const key = h.trim().replace(/\s+/g, "_");
    const hit = (Object.keys(ALIASES) as Exclude<ImportTarget, "ignore">[]).find((t) => ALIASES[t].test(key));
    if (hit && !used.has(hit)) {
      used.add(hit);
      return hit;
    }
    return "ignore";
  });
}

export interface NamedRef {
  id: string;
  name: string;
}

export interface RowResult {
  line: number;
  sku: string;
  title: string;
  action: "create" | "update" | "error";
  error?: string;
  uncategorised: boolean;
  category: string | null;
  supplier: string | null;
  supplierCost: string | null;
  landed: string | null;
  warranty: string;
}

const num = (v: string) => {
  const cleaned = v.replace(/[^\d.]/g, "");
  return cleaned && Number.isFinite(Number(cleaned)) ? Number(cleaned).toFixed(2) : null;
};

const findRef = (value: string, refs: NamedRef[]) => {
  const v = value.trim().toLowerCase();
  return v ? (refs.find((r) => r.id === value.trim() || r.name.toLowerCase() === v)?.id ?? null) : null;
};

export function analyse(
  csv: ParsedCsv,
  mapping: ImportTarget[],
  existingSkus: ReadonlySet<string>,
  categories: NamedRef[],
  suppliers: NamedRef[],
): { rows: RowResult[]; updates: number; creates: number; errors: number; uncategorised: number } {
  const col = (row: string[], t: ImportTarget) => {
    const i = mapping.indexOf(t);
    return i >= 0 ? (row[i] ?? "").trim() : "";
  };
  const seen = new Set<string>();
  const rows = csv.rows.map((row, i): RowResult => {
    const sku = col(row, "sku").toUpperCase();
    const title = col(row, "title");
    const catRaw = col(row, "category");
    const supRaw = col(row, "supplier");
    const category = findRef(catRaw, categories);
    const supplier = findRef(supRaw, suppliers);
    const base = {
      line: i + 2,
      sku,
      title,
      category,
      supplier,
      supplierCost: num(col(row, "supplier_cost_cny")),
      landed: num(col(row, "landed")),
      warranty: col(row, "warranty"),
      uncategorised: !category,
    };
    let error: string | undefined;
    if (!sku) error = "No SKU";
    else if (seen.has(sku)) error = `${sku} appears twice`;
    else if (!title && !existingSkus.has(sku)) error = "No product name";
    else if (catRaw && !category) error = `Unknown category “${catRaw}”`;
    else if (supRaw && !supplier) error = `Unknown supplier “${supRaw}”`;
    if (sku) seen.add(sku);
    return { ...base, action: error ? "error" : existingSkus.has(sku) ? "update" : "create", error };
  });
  return {
    rows,
    updates: rows.filter((r) => r.action === "update").length,
    creates: rows.filter((r) => r.action === "create").length,
    errors: rows.filter((r) => r.action === "error").length,
    uncategorised: rows.filter((r) => r.action !== "error" && r.uncategorised).length,
  };
}

const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/**
 * The file the backend imports (contract in docs/API-GAPS-SETTINGS-ADMIN.md):
 * ids for category/supplier, empty category = Uncategorised, rows in error
 * left out. Existing SKUs are updated, not duplicated.
 */
export function buildImportCsv(rows: RowResult[]): string {
  const head = "sku_code,title,category,default_supplier,supplier_cost_cny,landed_cost_last,warranty_note";
  const body = rows
    .filter((r) => r.action !== "error")
    .map((r) => [r.sku, r.title, r.category ?? "", r.supplier ?? "", r.supplierCost ?? "", r.landed ?? "", r.warranty].map(esc).join(","));
  return [head, ...body].join("\n");
}
