import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";

import { DatePicker } from "./date-picker";

function Controlled({
  mode = "date" as "date" | "datetime",
  initial = "2026-10-14",
  onChange = (_: string) => {},
}) {
  const [v, setV] = useState(initial);
  return (
    <>
      <label htmlFor="d">Ship by</label>
      <DatePicker
        id="d"
        mode={mode}
        value={v}
        onChange={(e) => {
          setV(e.target.value);
          onChange(e.target.value);
        }}
      />
    </>
  );
}

describe("<DatePicker>", () => {
  it("opens a dialog focused on the selected day, and picks with the keyboard", async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    render(<Controlled onChange={changed} />);
    const trigger = screen.getByRole("button", { name: /ship by/i });
    expect(trigger).toHaveTextContent("14 Oct 2026");
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("dialog", { name: /choose a date/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Wednesday, 14 October 2026" })).toHaveFocus();
    await user.keyboard("{ArrowRight}{ArrowDown}");
    expect(screen.getByRole("button", { name: "Thursday, 22 October 2026" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(changed).toHaveBeenCalledWith("2026-10-22");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveTextContent("22 Oct 2026");
  });

  it("keeps the time and stays open when picking a day in date-and-time mode", async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    render(<Controlled mode="datetime" initial="2026-10-14T23:59" onChange={changed} />);
    const trigger = screen.getByRole("button", { name: /ship by/i });
    expect(trigger).toHaveTextContent("14 Oct 2026, 23:59");
    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "Friday, 16 October 2026" }));
    expect(changed).toHaveBeenCalledWith("2026-10-16T23:59");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("Escape closes only the picker", async () => {
    const user = userEvent.setup();
    const outer = vi.fn();
    render(
      <div onKeyDown={outer}>
        <Controlled />
      </div>,
    );
    await user.click(screen.getByRole("button", { name: /ship by/i }));
    outer.mockClear();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: /ship by/i })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(outer).not.toHaveBeenCalled();
  });

  it("works with react-hook-form's register() unchanged", async () => {
    const user = userEvent.setup();
    const submitted = vi.fn();
    function Form() {
      const { register, handleSubmit } = useForm<{ eta: string }>({
        defaultValues: { eta: "2026-10-14" },
      });
      return (
        <form onSubmit={handleSubmit(submitted)}>
          <DatePicker aria-label="ETA" {...register("eta")} />
          <button type="submit">Save</button>
        </form>
      );
    }
    render(<Form />);
    const trigger = screen.getByRole("button", { name: "ETA" });
    expect(trigger).toHaveTextContent("14 Oct 2026");
    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "Tuesday, 20 October 2026" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(submitted.mock.calls[0]?.[0]).toEqual({ eta: "2026-10-20" });
  });
});

describe("<DatePicker> time", () => {
  it("offers every minute, 00 to 59", async () => {
    const user = userEvent.setup();
    render(<Controlled mode="datetime" initial="2026-10-14T09:00" />);
    await user.click(screen.getByRole("button", { name: /ship by/i }));
    await user.click(screen.getByRole("combobox", { name: "Minute" }));
    const minutes = screen.getAllByRole("option").map((o) => o.textContent);
    expect(minutes).toHaveLength(60);
    expect(minutes.slice(0, 4)).toEqual(["00", "01", "02", "03"]);
    expect(minutes.at(-1)).toBe("59");
  });
});
