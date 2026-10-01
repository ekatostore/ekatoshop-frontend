"use client";

import { Flame, Home, LayoutGrid, Package, User } from "lucide-react";
import { usePathname } from "next/navigation";

import { TabBarItem } from "@/components/nav/nav-item";

/** Screens with their own bottom action (join bar, pay button) or a focused flow hide the tab bar. */
const HIDE = /^\/(campaigns\/|checkout|orders\/[^/]+|requests\/new|support\/(?!help\/|pick)[^/]+|account\/refunds\/[^/]+\/destination)/;

/** Phone tab bar: Home (the landing page), Live (the campaign feed), Browse, Orders, Account. Hidden on desktop. */
export function ShopBottomNav() {
  const path = usePathname();
  if (HIDE.test(path)) return null;
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-border-hairline border-t bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      <div className="mx-auto flex max-w-md items-stretch">
        <TabBarItem href="/" label="Home" icon={Home} exact />
        <TabBarItem href="/live" label="Live" icon={Flame} />
        <TabBarItem href="/browse" label="Browse" icon={LayoutGrid} />
        <TabBarItem href="/orders" label="Orders" icon={Package} />
        <TabBarItem href="/account" label="Account" icon={User} />
      </div>
    </nav>
  );
}
