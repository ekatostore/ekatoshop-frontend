import { redirect } from "next/navigation";

import { PageHeader } from "@/components/ui";
import { SavedList } from "@/features/shop/components/saved-list";
import { fetchSaved } from "@/features/shop/queries";
import { hasSession } from "@/lib/auth/session";

export const metadata = { title: "Saved" };
export const dynamic = "force-dynamic";

export default async function SavedPage() {
  if (!(await hasSession("customer"))) redirect("/login?next=%2Fsaved");
  const saved = await fetchSaved();

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Saved" description="Group buys you've bookmarked." />
      <SavedList initial={saved} />
    </div>
  );
}
