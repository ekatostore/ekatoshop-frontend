import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/ui";
import { CustomerFilters } from "@/features/crm/components/customer-filters";
import { CustomerTable } from "@/features/crm/components/customer-table";
import { listCustomers } from "@/features/crm/queries";
import type { CustomerQuery } from "@/features/crm/types";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "Customers" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await guardArea("orders_customers");
  const sp = await searchParams;
  const search = first(sp.search);
  const suspended = first(sp.is_suspended);
  const pageParam = Number.parseInt(first(sp.page) ?? "1", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;

  const query: CustomerQuery = {
    page,
    ...(search ? { search } : {}),
    ...(suspended === "true" ? { is_suspended: true } : suspended === "false" ? { is_suspended: false } : {}),
  };
  const data = await listCustomers(query);

  const href = (p: number) => {
    const q = new URLSearchParams();
    if (search) q.set("search", search);
    if (suspended) q.set("is_suspended", suspended);
    q.set("page", String(p));
    return `/ops/customers?${q.toString()}`;
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Customers" />
      <CustomerFilters />
      <CustomerTable customers={data.results} />
      {page > 1 || data.next ? (
        <div className="flex items-center justify-between gap-3">
          {page > 1 ? <Link href={href(page - 1)} className="inline-flex items-center gap-1 text-body text-accent hover:underline"><ChevronLeft className="size-4" /> Previous</Link> : <span />}
          {data.next ? <Link href={href(page + 1)} className="inline-flex items-center gap-1 text-body text-accent hover:underline">Next <ChevronRight className="size-4" /></Link> : <span />}
        </div>
      ) : null}
    </div>
  );
}
