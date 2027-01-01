import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import type { FileTab } from "../../../../core/types/file.types";
import { SortableTabItem } from "../SortableTabItem";

const baseTab: FileTab = {
  id: "tab-1",
  name: "notes.md",
  content: "",
  savedContent: "",
  language: "markdown",
  previewType: "markdown",
  isModified: false,
  isPinned: false,
  cursorPos: { line: 1, col: 1, selectedChars: 0 },
  encoding: "UTF-8",
  lineEnding: "LF",
};

describe("SortableTabItem middle-click close", () => {
  it("prevents autoscroll on middle mousedown and closes unpinned tab on auxclick", () => {
    const onClose = vi.fn();
    const { container } = render(
      <SortableTabItem
        tab={baseTab}
        isActive={false}
        isVertical={false}
        tabIconTheme="vibrant"
        onSelect={vi.fn()}
        onClose={onClose}
        onTogglePin={vi.fn()}
        onContextMenu={vi.fn()}
        onLongPress={vi.fn()}
      />,
    );

    const tabEl = container.querySelector('[data-tab-id="tab-1"]')!;
    const mouseDownEvent = new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true,
      button: 1,
    });
    tabEl.dispatchEvent(mouseDownEvent);
    expect(mouseDownEvent.defaultPrevented).toBe(true);

    fireEvent(
      tabEl,
      new MouseEvent("auxclick", {
        bubbles: true,
        cancelable: true,
        button: 1,
      }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith(baseTab);
  });

  it("ignores middle-click close on pinned tabs", () => {
    const onClose = vi.fn();
    const pinnedTab: FileTab = { ...baseTab, isPinned: true };
    const { container } = render(
      <SortableTabItem
        tab={pinnedTab}
        isActive={false}
        isVertical={false}
        tabIconTheme="vibrant"
        onSelect={vi.fn()}
        onClose={onClose}
        onTogglePin={vi.fn()}
        onContextMenu={vi.fn()}
        onLongPress={vi.fn()}
      />,
    );

    const tabEl = container.querySelector('[data-tab-id="tab-1"]')!;
    fireEvent(
      tabEl,
      new MouseEvent("auxclick", {
        bubbles: true,
        cancelable: true,
        button: 1,
      }),
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});
