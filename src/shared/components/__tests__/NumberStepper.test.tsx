import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NumberStepper } from "../NumberStepper";

describe("NumberStepper", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("increments and decrements within bounds", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <NumberStepper
        label="Font Size"
        description="Editor code font size"
        value={14}
        min={11}
        max={28}
        unit="px"
        onChange={onChange}
      />,
    );

    expect(screen.getByText("14px")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Increase Font Size" }));
    expect(onChange).toHaveBeenCalledWith(15);

    await user.click(screen.getByRole("button", { name: "Decrease Font Size" }));
    expect(onChange).toHaveBeenCalledWith(13);
  });

  it("disables buttons at min and max boundaries", () => {
    const { rerender } = render(
      <NumberStepper
        label="Font Size"
        value={11}
        min={11}
        max={28}
        unit="px"
        onChange={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Decrease Font Size" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Increase Font Size" }),
    ).not.toBeDisabled();

    rerender(
      <NumberStepper
        label="Font Size"
        value={28}
        min={11}
        max={28}
        unit="px"
        onChange={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Increase Font Size" }),
    ).toBeDisabled();
  });

  it("continuously increments on press-and-hold and skips extra click on release", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();

    render(
      <NumberStepper
        label="Font Size"
        value={14}
        min={11}
        max={28}
        unit="px"
        onChange={onChange}
      />,
    );

    const increaseBtn = screen.getByRole("button", {
      name: "Increase Font Size",
    });

    fireEvent.pointerDown(increaseBtn, { button: 0, pointerType: "mouse" });
    // Before initial hold delay elapses, nothing repeats yet.
    act(() => {
      vi.advanceTimersByTime(399);
    });
    expect(onChange).not.toHaveBeenCalled();

    // After 400ms initial delay + two 75ms repeat ticks: 15, 16, 17.
    act(() => {
      vi.advanceTimersByTime(151);
    });
    expect(onChange).toHaveBeenNthCalledWith(1, 15);
    expect(onChange).toHaveBeenNthCalledWith(2, 16);
    expect(onChange).toHaveBeenNthCalledWith(3, 17);

    // Release and subsequent click should not add a 4th step.
    fireEvent.pointerUp(increaseBtn);
    fireEvent.click(increaseBtn);
    expect(onChange).toHaveBeenCalledTimes(3);

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it("stops repeating automatically when reaching bounds", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();

    render(
      <NumberStepper
        label="Font Size"
        value={13}
        min={11}
        max={28}
        unit="px"
        onChange={onChange}
      />,
    );

    const decreaseBtn = screen.getByRole("button", {
      name: "Decrease Font Size",
    });

    fireEvent.pointerDown(decreaseBtn, { button: 0, pointerType: "mouse" });
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenNthCalledWith(1, 12);
    expect(onChange).toHaveBeenNthCalledWith(2, 11);
  });
});
