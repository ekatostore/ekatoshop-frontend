import { notFound } from "next/navigation";

import { canMoveMoney } from "@/features/auth/permissions";
import { PlaceOrderForm } from "@/features/crm/components/place-order-form";
import type { OrderableCampaign } from "@/features/crm/place-order";
import { addresses } from "@/features/crm/profile";
import { listCustomerOrders } from "@/features/crm/profile-queries";
import { getCustomer } from "@/features/crm/queries";
import { listCampaigns } from "@/features/ops-campaigns/queries";
import { guardArea } from "@/features/ops/guard";
import { formatNational } from "@/lib/format/phone";

export const metadata = { title: "Place order" };
export const dynamic = "force-dynamic";

/**
 * Place order for a customer (wireframe 31). Only live campaigns take orders.
 * Recording MoMo/cash already collected needs the money permission.
 */
export default async function PlaceOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await guardArea("orders_customers", "create");
  const customer = await getCustomer((await params).id);
  if (!customer) notFound();
  const [campaigns, orders] = await Promise.all([
    listCampaigns({ status: "live", ordering: "deadline" }).catch(() => null),
    listCustomerOrders(customer).catch(() => ({ rows: [], complete: false })),
  ]);
  const address = addresses(customer, orders.rows)[0] ?? null;
  const rows: OrderableCampaign[] = (campaigns?.results ?? []).map((c) => ({
    id: c.id,
    code: c.code,
    title: c.title,
    product_title: c.product_title,
    committed_units: c.committed_units,
    moq_target: c.moq_target,
    per_buyer_cap: c.per_buyer_cap,
    tiers: c.tiers,
    status: c.status,
  }));
  const name = customer.full_name || formatNational(customer.phone);

  return (
    <div className="mx-auto w-full max-w-xl">
      <PlaceOrderForm
        customer={{ id: customer.id, name }}
        campaigns={rows}
        staffName={me.full_name || "staff"}
        canRecordPayment={canMoveMoney(me)}
        delivery={{
          label: address?.city || address?.area || "address on file",
          fee: address?.delivery_fee ?? null,
          addressId: address?.id ?? null,
        }}
      />
    </div>
  );
}
