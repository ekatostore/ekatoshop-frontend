import Link from "next/link";

import { MobileRow, MobileRows } from "@/components/ui";
import { cldUrl } from "@/features/uploads/cloudinary";
import { formatWhole } from "@/lib/format/money";

import type { Product } from "../types";

const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";

export interface CatalogRow {
  product: Product;
  category: string;
  supplier: string;
  /** Live/closing campaigns for this SKU right now. */
  live: number;
}

/** "3 · 1 live" - total from the API when it sends one; live from the campaign list. */
export function campaignsCell(row: CatalogRow): string {
  const live = row.live > 0 ? `${row.live} live` : "none";
  return typeof row.product.campaign_count === "number" ? `${row.product.campaign_count} · ${live}` : live;
}

function Thumb({ product }: { product: Product }) {
  const url = product.media.find((m) => m.kind === "image")?.url;
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary CDN URL
    <img src={cldUrl(url, { w: 72, h: 72, fill: true })} alt="" className="size-9 rounded-input-sm object-cover" loading="lazy" />
  ) : (
    <span className="block size-9 rounded-input-sm bg-hatch" aria-hidden />
  );
}

/** Product catalog table (wireframe 27). Rows open the product editor. */
export function ProductCatalog({ rows }: { rows: CatalogRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="rounded-card border border-border-card bg-surface px-5 py-8 text-center text-body text-secondary-text">
        No products match. Clear the filters, or add one with New product.
      </p>
    );
  }
  return (
    <>
      <div className="hidden overflow-hidden rounded-card border border-border-card bg-surface md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-body">
            <thead className="border-border-hairline border-b bg-table-head">
              <tr>
                <th className={`${HEAD} w-14 pl-4`}>
                  <span className="sr-only">Image</span>
                </th>
                <th className={HEAD}>SKU</th>
                <th className={HEAD}>Product</th>
                <th className={HEAD}>Category</th>
                <th className={HEAD}>Supplier</th>
                <th className={HEAD}>Landed</th>
                <th className={HEAD}>Last tier</th>
                <th className={`${HEAD} pr-4`}>Campaigns</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const p = row.product;
                return (
                  <tr key={p.id} className="border-border-hairline border-b last:border-0 hover:bg-table-head">
                    <td className="py-2.5 pr-3 pl-4">
                      <Thumb product={p} />
                    </td>
                    <td className="px-3 py-2.5 font-mono text-secondary-text">
                      <Link href={`/ops/catalog/products/${p.id}`} className="hover:text-accent hover:underline">
                        {p.sku_code}
                      </Link>
                    </td>
                    <td className="max-w-[280px] px-3 py-2.5 font-semibold text-ink">
                      <Link href={`/ops/catalog/products/${p.id}`} className="hover:underline">
                        {p.title}
                      </Link>
                      {p.is_active === false ? <span className="ml-2 font-normal text-caption text-muted">inactive</span> : null}
                    </td>
                    <td className="px-3 py-2.5 text-ink">{row.category}</td>
                    <td className="px-3 py-2.5 text-ink">{row.supplier}</td>
                    <td className="px-3 py-2.5 font-mono text-ink">{p.landed_cost_last ? formatWhole(p.landed_cost_last) : "-"}</td>
                    <td className="px-3 py-2.5 font-mono text-ink">{p.last_tier_price ? formatWhole(p.last_tier_price) : "-"}</td>
                    <td className="py-2.5 pr-4 pl-3 font-mono text-secondary-text">{campaignsCell(row)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <MobileRows>
        {rows.map((row) => (
          <MobileRow
            key={row.product.id}
            href={`/ops/catalog/products/${row.product.id}`}
            leading={<Thumb product={row.product} />}
            title={row.product.title}
            trailing={row.product.landed_cost_last ? formatWhole(row.product.landed_cost_last) : undefined}
            meta={
              <>
                <span className="font-mono">{row.product.sku_code}</span> · {row.category} · {row.supplier} ·{" "}
                <span className="font-mono">{campaignsCell(row)}</span>
              </>
            }
          />
        ))}
      </MobileRows>
    </>
  );
}
