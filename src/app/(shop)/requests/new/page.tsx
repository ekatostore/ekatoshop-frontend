import { Card, CardBody } from "@/components/ui";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { RequestForm } from "@/features/shop/components/request-form";
import { getCustomerMe } from "@/features/shop/customer-session";

export const metadata = { title: "Request a product" };

export default async function NewRequestPage({ searchParams }: { searchParams: Promise<{ product?: string | string[] }> }) {
  const sp = await searchParams;
  const product = (Array.isArray(sp.product) ? sp.product[0] : sp.product)?.slice(0, 200) ?? "";
  const me = await getCustomerMe();
  return (
    <div className="mx-auto w-full max-w-2xl">
      <MobileBar title="Request a product" backHref="/search" />
      <header className="mb-4 hidden lg:block">
        <h1 className="font-bold text-heading text-ink">Request a product</h1>
        <p className="mt-1 text-body text-secondary-text">Tell us what you want and we’ll look for a supplier. When enough people ask for the same thing, we open a group buy.</p>
      </header>
      <Card className="eka-rise">
        <CardBody className="lg:p-5">
          <RequestForm initialProduct={product} phone={me?.phone ?? null} />
        </CardBody>
      </Card>
    </div>
  );
}
