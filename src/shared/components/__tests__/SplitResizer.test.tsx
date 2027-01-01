import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SplitResizer } from "../SplitResizer";

describe("SplitResizer", () => {
  it("renders a 1px vertical separator with expanded hit target and forwards mousedown", () => {
    const onMouseDown = vi.fn();
    render(
      <SplitResizer
        onMouseDown={onMouseDown}
        title="Drag to resize split view"
      />,
    );

    const separator = screen.getByRole("separator", {
      name: "Drag to resize split view",
    });
    expect(separator).toHaveAttribute("aria-orientation", "vertical");
    expect(separator).toHaveAttribute("title", "Drag to resize split view");
    expect(separator).toHaveAttribute("data-dragging", "false");
    expect(separator.className).toContain("w-px");

    fireEvent.mouseDown(separator);
    expect(onMouseDown).toHaveBeenCalledTimes(1);
  });

  it("highlights the visual divider immediately while dragging", () => {
    const { container } = render(
      <SplitResizer onMouseDown={vi.fn()} isDragging />,
    );

    const separator = screen.getByRole("separator");
    expect(separator).toHaveAttribute("data-dragging", "true");

    const visualBar = container.querySelector(".pointer-events-none");
    expect(visualBar?.className).toContain("w-[3px]");
    expect(visualBar?.className).toContain("bg-[var(--accent)]");
  });

  it("forwards double-click events to reset divider size", () => {
    const onDoubleClick = vi.fn();
    render(
      <SplitResizer onMouseDown={vi.fn()} onDoubleClick={onDoubleClick} />,
    );

    fireEvent.doubleClick(screen.getByRole("separator"));
    expect(onDoubleClick).toHaveBeenCalledTimes(1);
  });
});
