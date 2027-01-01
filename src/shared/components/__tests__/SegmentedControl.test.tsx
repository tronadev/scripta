import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Monitor, Sun, Moon } from "lucide-react";
import { SegmentedControl } from "../SegmentedControl";

describe("SegmentedControl", () => {
  const options = [
    { value: "system", label: "System", icon: <Monitor /> },
    { value: "light", label: "Light", icon: <Sun /> },
    { value: "dark", label: "Dark", icon: <Moon /> },
  ] as const;

  it("renders icon-only radios with accessible labels and fires onChange on click", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <SegmentedControl
        ariaLabel="Theme Mode"
        iconOnly
        options={options}
        value="dark"
        onChange={onChange}
      />,
    );

    const group = screen.getByRole("radiogroup", { name: "Theme Mode" });
    expect(group).toBeInTheDocument();

    const darkRadio = screen.getByRole("radio", { name: "Dark" });
    const lightRadio = screen.getByRole("radio", { name: "Light" });
    expect(darkRadio).toHaveAttribute("aria-checked", "true");
    expect(lightRadio).toHaveAttribute("aria-checked", "false");
    expect(lightRadio).toHaveAttribute("title", "Light");

    await user.click(lightRadio);
    expect(onChange).toHaveBeenCalledWith("light");
  });

  it("supports arrow-key cycling across options", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <SegmentedControl
        ariaLabel="Theme Mode"
        iconOnly
        options={options}
        value="system"
        onChange={onChange}
      />,
    );

    const systemRadio = screen.getByRole("radio", { name: "System" });
    systemRadio.focus();

    await user.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenCalledWith("light");

    await user.keyboard("{ArrowLeft}");
    expect(onChange).toHaveBeenCalledWith("system");
  });
});
