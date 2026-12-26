import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingSelect } from "../SettingSelect";

const OPTIONS = [
  { value: 85, label: "85%", hint: "Compact" },
  { value: 100, label: "100%", hint: "Default" },
  { value: 125, label: "125%", hint: "Large" },
];

describe("SettingSelect", () => {
  it("opens dropdown popover and selects an option", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <SettingSelect<number>
        label="UI Scale"
        description="Scale interface elements"
        value={100}
        options={OPTIONS}
        onChange={onChange}
      />,
    );

    expect(screen.getByText("UI Scale")).toBeInTheDocument();
    expect(screen.getByText("Scale interface elements")).toBeInTheDocument();

    const trigger = screen.getByRole("button", { name: "UI Scale" });
    expect(trigger).toHaveTextContent("100%");

    await user.click(trigger);
    expect(screen.getByText("Large")).toBeInTheDocument();

    const activeItem = screen.getByRole("menuitem", { name: /100%/i });
    expect(activeItem).toHaveAttribute("aria-current", "true");
    expect(activeItem).not.toHaveTextContent("✓");

    await user.click(screen.getByRole("menuitem", { name: /125%/i }));
    expect(onChange).toHaveBeenCalledWith(125);
  });

  it("disables trigger button when disabled is true", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <SettingSelect<number>
        label="UI Scale"
        value={100}
        options={OPTIONS}
        onChange={onChange}
        disabled
      />,
    );

    const trigger = screen.getByRole("button", { name: "UI Scale" });
    expect(trigger).toBeDisabled();
    await user.click(trigger);
    expect(screen.queryByRole("menuitem")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});
