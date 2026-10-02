import Link from "next/link";
import { redirect } from "next/navigation";

import { MobileBar } from "@/features/shop/components/mobile-bar";
import { SavedList } from "@/features/shop/components/saved-list";
import { fetchSaved } from "@/features/shop/queries";
import { hasSession } from "@/lib/auth/session";

export const metadata = { title: "Saved" };
export const dynamic = "force-dynamic";

/** Saved group buys (design: Saved). */
export default async function SavedPage() {
  if (!(await hasSession("customer"))) redirect("/login?next=%2Fsaved");
  const saved = await fetchSaved();

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <MobileBar title="Saved" backHref="/account" />
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="hidden font-bold text-ink text-display-lg lg:block lg:text-[1.75rem] lg:leading-tight">Saved</h1>
          <p className="text-body text-secondary-text lg:mt-1">
            Group buys you’ve bookmarked{saved.length ? ` · ${saved.length} saved` : ""}. Join before they close.
          </p>
        </div>
        {saved.length ? (
          <Link href="/live" className="w-fit font-semibold text-accent text-body hover:underline">
            Browse live group buys
          </Link>
        ) : null}
      </header>
      <SavedList initial={saved} serverNow={new Date().toISOString()} />
    </div>
  );
}
