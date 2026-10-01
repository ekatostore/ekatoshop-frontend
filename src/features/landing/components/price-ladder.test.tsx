import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PriceLadder } from "./price-ladder";

const tiers = [
  { min: 1, max: 49, price: 4600 },
  { min: 50, max: 99, price: 4250 },
  { min: 100, max: null, price: 3950 },
];

describe("<PriceLadder>", () => {
  it("steps the price down as the group grows past each tier", () => {
    render(<PriceLadder tiers={tiers} shopPrice={5600} product="14-inch laptop" label="People in the group" />);
    const slider = screen.getByRole("slider", { name: /people in the group/i });
    expect(screen.getByRole("status")).toHaveTextContent("4,250");

    fireEvent.change(slider, { target: { value: "20" } });
    expect(screen.getByRole("status")).toHaveTextContent("4,600");
    expect(screen.getByText(/18% below the shop price/)).toBeInTheDocument();

    fireEvent.change(slider, { target: { value: "120" } });
    expect(screen.getByRole("status")).toHaveTextContent("3,950");
    expect(screen.getByText(/29% below the shop price/)).toBeInTheDocument();
    const current = screen.getAllByRole("listitem").find((li) => li.className.includes("bg-lp-marigold-fill"));
    expect(current).toHaveTextContent("100+ people");
  });
});
