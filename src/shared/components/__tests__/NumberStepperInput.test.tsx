import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NumberStepperInput } from "../NumberStepperInput";

describe("NumberStepperInput", () => {
  it("renders a text/numeric input with increment and decrement buttons", () => {
    const onChange = vi.fn();
    render(
      <NumberStepperInput value="10" onChange={onChange} min={0} max={20} />,
    );

    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveAttribute("inputmode", "numeric");

    fireEvent.click(screen.getByRole("button", { name: "Increment value" }));
    expect(onChange).toHaveBeenCalledWith("11");

    fireEvent.click(screen.getByRole("button", { name: "Decrement value" }));
    expect(onChange).toHaveBeenCalledWith("9");
  });

  it("supports ArrowUp/ArrowDown and Shift modifier stepping with clamping", () => {
    const onChange = vi.fn();
    render(
      <NumberStepperInput value="15" onChange={onChange} min={0} max={20} />,
    );

    const input = screen.getByRole("textbox");
    fireEvent.keyDown(input, { key: "ArrowUp", shiftKey: true });
    expect(onChange).toHaveBeenCalledWith("20");

    fireEvent.keyDown(input, { key: "ArrowDown", shiftKey: true });
    expect(onChange).toHaveBeenCalledWith("5");
  });

  it("disables boundary buttons at min and max", () => {
    const { rerender } = render(
      <NumberStepperInput value="0" onChange={vi.fn()} min={0} max={5} />,
    );
    expect(
      screen.getByRole("button", { name: "Decrement value" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Increment value" }),
    ).toBeEnabled();

    rerender(
      <NumberStepperInput value="5" onChange={vi.fn()} min={0} max={5} />,
    );
    expect(
      screen.getByRole("button", { name: "Increment value" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Decrement value" }),
    ).toBeEnabled();
  });
});
