import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";

import { FilterSelect } from "./filter-select";
import { Select } from "./select";

function Regions({ onChange }: { onChange?: (v: string) => void }) {
  const [v, setV] = useState("Ashanti");
  return (
    <form data-testid="form">
      <label htmlFor="region">Region</label>
      <Select
        id="region"
        name="region"
        value={v}
        onChange={(e) => {
          setV(e.target.value);
          onChange?.(e.target.value);
        }}
      >
        <option>Greater Accra</option>
        <option>Ashanti</option>
        <option disabled>Western (paused)</option>
        <option>Volta</option>
      </Select>
    </form>
  );
}

describe("<Select>", () => {
  it("is a labelled combobox showing the current option", () => {
    render(<Regions />);
    const box = screen.getByRole("combobox", { name: /region/i });
    expect(box).toHaveTextContent("Ashanti");
    expect(box).toHaveAttribute("aria-expanded", "false");
    expect(box).toHaveAttribute("aria-haspopup", "listbox");
  });

  it("opens with the keyboard, skips disabled options, and chooses with Enter", async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    render(<Regions onChange={changed} />);
    const box = screen.getByRole("combobox", { name: /region/i });
    box.focus();
    await user.keyboard("{ArrowDown}");
    expect(box).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("option", { name: "Ashanti" })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowDown}");
    expect(box.getAttribute("aria-activedescendant")).toBe(screen.getByRole("option", { name: "Volta" }).id);
    await user.keyboard("{Enter}");
    expect(changed).toHaveBeenCalledWith("Volta");
    expect(box).toHaveTextContent("Volta");
    expect(box).toHaveAttribute("aria-expanded", "false");
    expect(box).toHaveFocus();
  });

  it("Escape closes only the list, not what contains it", async () => {
    const user = userEvent.setup();
    const outer = vi.fn();
    render(
      <div onKeyDown={outer}>
        <Regions />
      </div>,
    );
    const box = screen.getByRole("combobox", { name: /region/i });
    await user.click(box);
    expect(box).toHaveAttribute("aria-expanded", "true");
    outer.mockClear();
    await user.keyboard("{Escape}");
    expect(box).toHaveAttribute("aria-expanded", "false");
    expect(outer).not.toHaveBeenCalled();
  });

  it("chooses with a click and submits the value by name", async () => {
    const user = userEvent.setup();
    render(<Regions />);
    await user.click(screen.getByRole("combobox", { name: /region/i }));
    await user.click(screen.getByRole("option", { name: "Greater Accra" }));
    const data = new FormData(screen.getByTestId("form") as HTMLFormElement);
    expect(data.get("region")).toBe("Greater Accra");
  });

  it("type-to-find changes the value while closed, like a native select", async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    render(<Regions onChange={changed} />);
    screen.getByRole("combobox", { name: /region/i }).focus();
    await user.keyboard("v");
    expect(changed).toHaveBeenCalledWith("Volta");
  });

  it("works with react-hook-form's register() unchanged", async () => {
    const user = userEvent.setup();
    const submitted = vi.fn();
    function Form() {
      const { register, handleSubmit } = useForm<{ channel: string }>({ defaultValues: { channel: "whatsapp" } });
      return (
        <form onSubmit={handleSubmit(submitted)}>
          <Select aria-label="Channel" {...register("channel")}>
            <option value="sms">SMS</option>
            <option value="whatsapp">WhatsApp</option>
          </Select>
          <button type="submit">Save</button>
        </form>
      );
    }
    render(<Form />);
    const box = screen.getByRole("combobox", { name: "Channel" });
    expect(box).toHaveTextContent("WhatsApp");
    await user.click(box);
    await user.click(screen.getByRole("option", { name: "SMS" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(submitted).toHaveBeenCalled();
    expect(submitted.mock.calls[0]?.[0]).toEqual({ channel: "sms" });
  });
});

describe("<Select> inside a <label>", () => {
  it("closes after choosing - the label must not reopen it", async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    render(
      <label>
        <span>Language</span>
        <Select defaultValue="en" onChange={(e) => changed(e.target.value)}>
          <option value="en">English</option>
          <option value="tw">Twi</option>
        </Select>
      </label>,
    );
    const box = screen.getByRole("combobox", { name: /language/i });
    await user.click(box);
    expect(box).toHaveAttribute("aria-expanded", "true");
    await user.click(screen.getByRole("option", { name: "Twi" }));
    expect(changed).toHaveBeenCalledWith("tw");
    expect(box).toHaveAttribute("aria-expanded", "false");
    expect(box).toHaveTextContent("Twi");
  });
});

describe("<FilterSelect>", () => {
  it("reads 'Label: Value' and keeps the label as its name", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<FilterSelect label="Campaign" value="" options={[{ value: "", label: "All" }, { value: "c1", label: "Air fryer" }]} onChange={(e) => onChange(e.target.value)} />);
    const box = screen.getByRole("combobox", { name: "Campaign" });
    expect(box).toHaveTextContent("Campaign: All");
    await user.click(box);
    await user.click(screen.getByRole("option", { name: "Air fryer" }));
    expect(onChange).toHaveBeenCalledWith("c1");
  });
});
