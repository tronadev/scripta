import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { useKeybindingStore } from "../../../../core/commands/keybindingStore";
import { GoToModal } from "../GoToModal";
import type { GoToNavigator } from "../../services/goToTarget";

function makeNavigator(overrides: Partial<GoToNavigator> = {}): GoToNavigator {
  return {
    getCurrentPosition: () => ({
      line: 11,
      col: 1,
      maxLines: 33,
      offset: 288,
      maxOffset: 665,
    }),
    getBookmarks: () => [],
    goToLine: vi.fn(),
    goToOffset: vi.fn(),
    jumpToBookmark: vi.fn(),
    ...overrides,
  };
}

describe("GoToModal", () => {
  it("renders streamlined header, high-contrast Go button, and unified Cancel footer", () => {
    render(
      <GoToModal isOpen={true} onClose={vi.fn()} navigator={makeNavigator()} />,
    );

    expect(screen.getByRole("heading", { name: "Go To" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Help" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("tabpanel")).toBeInTheDocument();

    const goBtn = screen.getByRole("button", { name: "Go" });
    expect(goBtn).toHaveClass("text-[var(--text-on-accent)]");
    expect(goBtn).toBeEnabled();

    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    expect(screen.getByText(/Press/i)).toBeInTheDocument();
  });

  it("supports line:col syntax and validates line bounds", () => {
    const goToLine = vi.fn();
    const onClose = vi.fn();

    render(
      <GoToModal
        isOpen={true}
        onClose={onClose}
        navigator={makeNavigator({ goToLine })}
      />,
    );

    const input = screen.getByLabelText("You want to go to:");
    const goBtn = screen.getByRole("button", { name: "Go" });

    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveAttribute("inputmode", "numeric");

    fireEvent.change(input, { target: { value: "99" } });
    expect(goBtn).toBeDisabled();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(
      screen.getByText("Enter a line between 1 and 33 (or line:col)."),
    ).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "12:5" } });
    expect(goBtn).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Increment value" }));
    expect(input).toHaveValue("13:5");
    fireEvent.click(goBtn);

    expect(goToLine).toHaveBeenCalledWith(13, 5);
    expect(onClose).toHaveBeenCalled();
  });

  it("uses unified stepper input on Offset tab, validates bounds, and jumps", () => {
    const goToOffset = vi.fn();
    const onClose = vi.fn();

    render(
      <GoToModal
        isOpen={true}
        onClose={onClose}
        navigator={makeNavigator({ goToOffset })}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Offset" }));
    const input = screen.getByLabelText("You want to go to:");
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveAttribute("inputmode", "numeric");
    const goBtn = screen.getByRole("button", { name: "Go" });

    fireEvent.change(input, { target: { value: "700" } });
    expect(goBtn).toBeDisabled();
    expect(
      screen.getByText("Enter an offset between 0 and 665."),
    ).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "100" } });
    expect(goBtn).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Increment value" }));
    expect(input).toHaveValue("101");
    fireEvent.click(goBtn);

    expect(goToOffset).toHaveBeenCalledWith(101);
    expect(onClose).toHaveBeenCalled();
  });

  it("hides Press Enter to jump, disables Go, and renders dynamic toggle shortcut on empty Bookmark tab", () => {
    useKeybindingStore.getState().setKeybinding("file.toggleBookmark", {
      key: "KeyB",
      ctrl: false,
      alt: true,
      shift: false,
      meta: false,
    });

    try {
      render(
        <GoToModal
          isOpen={true}
          onClose={vi.fn()}
          navigator={makeNavigator({ getBookmarks: () => [] })}
        />,
      );

      fireEvent.click(screen.getByRole("tab", { name: "Bookmark" }));
      expect(screen.getByText("No Bookmarks Found")).toBeInTheDocument();
      expect(screen.getByText("Alt+B")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Go" })).toBeDisabled();
      expect(screen.queryByText(/Press/i)).not.toBeInTheDocument();
    } finally {
      useKeybindingStore.getState().resetKeybinding("file.toggleBookmark");
    }
  });

  it("uses listbox semantics, text-on-accent highlight, and arrow navigation on Bookmark tab", () => {
    const jumpToBookmark = vi.fn();
    const onClose = vi.fn();

    render(
      <GoToModal
        isOpen={true}
        onClose={onClose}
        navigator={makeNavigator({
          jumpToBookmark,
          getBookmarks: () => [
            {
              line: 5,
              pos: 40,
              text: "# First heading",
            },
            {
              line: 12,
              pos: 120,
              text: "## Second heading",
            },
          ],
        })}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: /Bookmark/i }));
    const listbox = screen.getByRole("listbox", { name: "Saved bookmarks" });
    const options = screen.getAllByRole("option");
    expect(options[0]).toHaveClass("text-[var(--text-on-accent)]");
    expect(screen.getByText(/Press/i)).toBeInTheDocument();

    fireEvent.keyDown(listbox, { key: "ArrowDown" });
    expect(options[1]).toHaveAttribute("aria-selected", "true");

    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(jumpToBookmark).toHaveBeenCalledWith(12);
    expect(onClose).toHaveBeenCalled();
  });
});
