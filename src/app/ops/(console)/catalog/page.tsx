import Link from "next/link";
import type { ReactNode } from "react";

import { PageLinks, PagePanel } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { can } from "@/features/auth/permissions";
import { BulkImportButton } from "@/features/catalog/components/bulk-import-dialog";
import { CategoriesBoard } from "@/features/catalog/components/categories-board";
import { DutyPanel } from "@/features/catalog/components/duty-panel";
import { FxPanel } from "@/features/catalog/components/fx-panel";
import { ProductCatalog } from "@/features/catalog/components/product-catalog";
import { ProductFilters } from "@/features/catalog/components/product-filters";
import { SupplierPanel, SuppliersTable } from "@/features/catalog/components/suppliers-board";
import { getCatalogLookups, listDutyClasses, listFxRates, listProducts } from "@/features/catalog/queries";
import { listPurchaseOrders } from "@/features/fulfilment/queries";
import type { PurchaseOrder } from "@/features/fulfilment/types";
import { listCampaigns } from "@/features/ops-campaigns/queries";
import type { CampaignAdmin } from "@/features/ops-campaigns/types";
import { guardArea } from "@/features/ops/guard";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
type Tab = "products" | "suppliers" | "categories" | "duty" | "fx";

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const tab = first((await searchParams).tab);
  return { title: tab === "suppliers" ? "Suppliers" : tab === "categories" ? "Categories" : tab === "duty" ? "Duty classes" : tab === "fx" ? "FX rates" : "Product catalog" };
}

async function liveCampaigns(): Promise<CampaignAdmin[]> {
  const rows: CampaignAdmin[] = [];
  for (let page = 1; page <= 4; page += 1) {
    const data = await listCampaigns({ status__in: ["live", "closing"], page });
    rows.push(...data.results);
    if (!data.next) break;
  }
  return rows;
}

function countBy(rows: CampaignAdmin[], key: "product" | "category"): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of rows) out[c[key]] = (out[c[key]] ?? 0) + 1;
  return out;
}

function MoreViews({ current, settings }: { current: Tab; settings: boolean }) {
  const views: { tab: Tab; label: string }[] = [
    { tab: "products", label: "Products" },
    { tab: "categories", label: "Categories" },
    { tab: "suppliers", label: "Suppliers" },
    ...(settings ? ([{ tab: "duty", label: "Duty classes" }, { tab: "fx", label: "FX rates" }] as const) : []),
  ];
  return (
    <nav aria-label="Catalog views" className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-body">
      {views.map((v) => (
        <Link
          key={v.tab}
          href={v.tab === "products" ? "/ops/catalog" : `/ops/catalog?tab=${v.tab}`}
          aria-current={v.tab === current ? "page" : undefined}
          className={cn(v.tab === current ? "font-semibold text-ink" : "text-accent hover:underline")}
        >
          {v.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * /ops/catalog - Product catalog (wireframe 27, default), ?tab=suppliers
 * (30, `&supplier=` selects), ?tab=categories (29 + drawer from 28), and the
 * settings views ?tab=duty / ?tab=fx.
 */
export default async function CatalogPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await guardArea("campaigns");
  const canEdit = can(me, "campaigns", "edit");
  const canSettings = can(me, "settings_admin", "view");
  const sp = await searchParams;
  const raw = first(sp.tab);
  let tab: Tab = raw === "suppliers" || raw === "categories" || raw === "duty" || raw === "fx" ? raw : "products";
  if ((tab === "duty" || tab === "fx") && !canSettings) tab = "products";
  const pageParam = Number.parseInt(first(sp.page) ?? "1", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;

  let body: ReactNode;

  if (tab === "products") {
    const q = first(sp.q);
    const category = first(sp.category);
    const supplier = first(sp.supplier);
    const [list, lookups, live] = await Promise.all([
      listProducts({ page, ...(q ? { search: q } : {}), ...(category ? { category } : {}), ...(supplier ? { default_supplier: supplier } : {}) }),
      getCatalogLookups(),
      liveCampaigns().catch(() => [] as CampaignAdmin[]),
    ]);
    const catName = new Map(lookups.categories.map((c) => [c.id, c.name]));
    const supName = new Map(lookups.suppliers.map((s) => [s.id, s.company_name]));
    const liveBy = countBy(live, "product");
    const hrefFor = (p: number) => {
      const params = new URLSearchParams();
      for (const k of ["q", "category", "supplier"]) {
        const v = first(sp[k]);
        if (v) params.set(k, v);
      }
      params.set("page", String(p));
      return `/ops/catalog?${params.toString()}`;
    };
    body = (
      <PagePanel
        title="Product catalog"
        description={`${list.count} product${list.count === 1 ? "" : "s"} · reusable across campaigns`}
        actions={
          canEdit ? (
            <>
              <BulkImportButton
                categories={lookups.categories.map((c) => ({ id: c.id, name: c.name }))}
                suppliers={lookups.suppliers.filter((s) => s.is_active !== false).map((s) => ({ id: s.id, name: s.company_name }))}
              />
              <Link href="/ops/catalog/products/new" className={buttonVariants({ size: "desktop", className: "flex-1 sm:flex-none" })}>
                + New product
              </Link>
            </>
          ) : null
        }
      >
        <ProductFilters
          categories={lookups.categories.map((c) => ({ value: c.id, label: c.parent ? `↳ ${c.name}` : c.name }))}
          suppliers={lookups.suppliers.map((s) => ({ value: s.id, label: s.company_name }))}
        />
        <ProductCatalog
          rows={list.results.map((product) => ({
            product,
            category: product.category_name ?? catName.get(product.category) ?? "-",
            supplier: product.default_supplier_name ?? (product.default_supplier ? (supName.get(product.default_supplier) ?? "-") : "-"),
            live: product.live_campaign_count ?? liveBy[product.id] ?? 0,
          }))}
        />
        {list.count > PAGE_SIZE ? <PageLinks page={page} totalPages={Math.ceil(list.count / PAGE_SIZE)} hrefFor={hrefFor} /> : null}
      </PagePanel>
    );
  } else if (tab === "suppliers") {
    const { suppliers, categories } = await getCatalogLookups();
    const q = first(sp.q)?.toLowerCase();
    // Removed (deactivated) suppliers are hidden unless asked for (?show=removed).
    const showRemoved = first(sp.show) === "removed";
    const removedCount = suppliers.filter((s) => s.is_active === false).length;
    const inView = suppliers.filter((s) => (s.is_active === false) === showRemoved);
    const shown = q ? inView.filter((s) => `${s.company_name} ${s.contact_person ?? ""} ${s.city ?? ""}`.toLowerCase().includes(q)) : inView;
    const selected = shown.find((s) => s.id === first(sp.supplier)) ?? shown[0] ?? null;
    let pos: PurchaseOrder[] = [];
    let poCount: number | null = null;
    if (selected) {
      try {
        const found: PurchaseOrder[] = [];
        for (let p = 1; p <= 2; p += 1) {
          const data = await listPurchaseOrders({ page: p, search: selected.company_name });
          found.push(...data.results.filter((po) => po.supplier === selected.id));
          if (!data.next) {
            poCount = found.length;
            break;
          }
        }
        pos = found;
      } catch {
        pos = [];
      }
    }
    body = (
      <PagePanel
        title="Suppliers"
        actions={
          canEdit ? (
            <Link href="/ops/catalog/suppliers/new" className={buttonVariants({ size: "desktop", className: "w-full sm:w-auto" })}>
              + Add supplier
            </Link>
          ) : null
        }
      >
        {removedCount > 0 || showRemoved ? (
          <p className="mb-3 text-body text-secondary-text">
            {showRemoved ? (
              <>Showing removed suppliers. <Link href="/ops/catalog?tab=suppliers" className="font-semibold text-accent hover:underline">Back to active suppliers</Link></>
            ) : (
              <Link href="/ops/catalog?tab=suppliers&show=removed" className="font-semibold text-accent hover:underline">Show removed ({removedCount})</Link>
            )}
          </p>
        ) : null}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <SuppliersTable
            suppliers={shown}
            categoryNames={new Map(categories.map((c) => [c.id, c.name]))}
            selectedId={selected?.id ?? null}
            hrefFor={(id) => `/ops/catalog?tab=suppliers${showRemoved ? "&show=removed" : ""}&supplier=${id}`}
          />
          {selected ? <SupplierPanel supplier={selected} pos={pos} poCount={poCount} canEdit={canEdit} /> : null}
        </div>
      </PagePanel>
    );
  } else if (tab === "categories") {
    const [{ categories, duty }, live] = await Promise.all([getCatalogLookups(), liveCampaigns().catch(() => [] as CampaignAdmin[])]);
    const needCounts = categories.filter((c) => typeof c.product_count !== "number").slice(0, 40);
    const productCounts = Object.fromEntries(
      await Promise.all(
        needCounts.map(async (c) => [c.id, await listProducts({ category: c.id }).then((d) => d.count).catch(() => 0)] as const),
      ),
    );
    body = <CategoriesBoard categories={categories} duty={duty} counts={{ products: productCounts, live: countBy(live, "category") }} canEdit={canEdit} />;
  } else if (tab === "duty") {
    body = (
      <PagePanel title="Duty classes">
        <DutyPanel items={(await listDutyClasses()).results} canEdit={can(me, "settings_admin", "edit")} />
      </PagePanel>
    );
  } else {
    body = (
      <PagePanel title="FX rates">
        <FxPanel items={(await listFxRates()).results} canEdit={can(me, "settings_admin", "edit")} />
      </PagePanel>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {body}
      <MoreViews current={tab} settings={canSettings} />
    </div>
  );
}
