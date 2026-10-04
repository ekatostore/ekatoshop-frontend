import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { activeTab, ShopBottomNav, shouldHide } from "./shop-bottom-nav";

describe("tab bar: which tab is lit", () => {
  it("keeps a tab lit across its whole section", () => {
    expect(activeTab("/")).toBe("home");
    expect(activeTab("/live")).toBe("live");
    expect(activeTab("/categories/electronics")).toBe("browse");
    expect(activeTab("/orders")).toBe("orders");
    expect(activeTab("/saved")).toBe("account");
    expect(activeTab("/requests")).toBe("account");
    expect(activeTab("/how-it-works")).toBeNull();
  });

  it("steps aside for screens with their own bottom action", () => {
    expect(shouldHide("/campaigns/123")).toBe(true);
    expect(shouldHide("/checkout")).toBe(true);
    expect(shouldHide("/orders")).toBe(false);
  });
});

describe("tab bar: signals", () => {
  it("shows the open-order count and the live dot, and says so to screen readers", () => {
    nav.path = "/live";
    render(<ShopBottomNav me={{ full_name: "Ama Mensah" }} openOrders={2} live />);
    expect(screen.getByRole("link", { name: "Orders, 2 open" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Live, group buys open now" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("shows the buyer's initials without a photo, and a person icon when signed out", () => {
    nav.path = "/account";
    const { unmount } = render(<ShopBottomNav me={{ full_name: "Ama Mensah" }} />);
    expect(screen.getByText("AM")).toBeInTheDocument();
    unmount();
    render(<ShopBottomNav me={null} />);
    expect(screen.getByRole("link", { name: "Account" })).toHaveAttribute("aria-current", "page");
  });

  it("caps a big order count", () => {
    nav.path = "/";
    render(<ShopBottomNav me={{ full_name: "A" }} openOrders={150} />);
    expect(screen.getByText("99+")).toBeInTheDocument();
  });
});
