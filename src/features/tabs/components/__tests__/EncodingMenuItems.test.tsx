import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FileTab } from "../../../../core/types/file.types";
import { clearRawBuffers, setRawBuffer } from "../../../../core/encoding";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

import { DropdownMenu } from "../../../../shared/components/DropdownMenu";
import { EncodingMenuItems } from "../EncodingMenuItems";
import { useEditorStore } from "../../store";

function makeTab(overrides: Partial<FileTab> = {}): FileTab {
  return {
    id: "t1",
    name: "notes.txt",
    content: "hello",
    savedContent: "hello",
    language: "plaintext",
    isModified: false,
    encoding: "UTF-8",
    savedEncoding: "UTF-8",
    lineEnding: "LF",
    ...overrides,
  };
}

function renderEncodingMenu() {
  return render(
    <DropdownMenu trigger={<button type="button">Encoding</button>}>
      <EncodingMenuItems />
    </DropdownMenu>,
  );
}

describe("EncodingMenuItems", () => {
  beforeEach(() => {
    clearRawBuffers();
    Object.defineProperty(window, "innerWidth", {
      value: 1440,
      writable: true,
      configurable: true,
    });
    useEditorStore.setState({
      tabs: [makeTab()],
      activeTabId: "t1",
      tabGroups: [],
      recentTabIds: ["t1"],
    });
  });

  it("disables Reopen when no raw bytes or fileHandle exist, while keeping Convert enabled for non-current encodings", async () => {
    const user = userEvent.setup();
    renderEncodingMenu();

    await user.click(screen.getByText("Encoding"));
    expect(screen.getByText("Reopen with Encoding")).toBeTruthy();
    expect(screen.getByText("Convert Encoding")).toBeTruthy();

    expect(
      (screen.getByRole("menuitem", { name: /^✓?\s*UTF-8$/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole("menuitem", {
          name: "Convert to UTF-8",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole("menuitem", {
          name: "Convert to UTF-8-BOM",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it("enables Reopen and Character sets submenu when raw bytes exist and calls convert cleanly", async () => {
    setRawBuffer("t1", new TextEncoder().encode("hello"));
    const user = userEvent.setup();
    renderEncodingMenu();

    await user.click(screen.getByText("Encoding"));
    expect(
      (
        screen.getByRole("menuitem", {
          name: "ANSI (Windows-1252)",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);

    fireEvent.mouseEnter(
      screen.getByText("Character sets").closest(".group\\/sub")!,
    );
    expect(
      screen.getByRole("menuitem", { name: "Japanese (Shift-JIS)" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("menuitem", { name: "Vietnamese (Windows-1258)" }),
    ).toBeTruthy();

    await user.click(
      screen.getByRole("menuitem", { name: "Convert to UTF-8-BOM" }),
    );
    expect(useEditorStore.getState().tabs[0].encoding).toBe("UTF-8-BOM");
  });

  it("disables all encoding actions when tab is locked or an image", async () => {
    setRawBuffer("t1", new TextEncoder().encode("hello"));
    useEditorStore.setState({ tabs: [makeTab({ isLocked: true })] });
    const user = userEvent.setup();
    const { rerender } = renderEncodingMenu();

    await user.click(screen.getByText("Encoding"));
    expect(
      (
        screen.getByRole("menuitem", {
          name: "ANSI (Windows-1252)",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole("menuitem", {
          name: "Convert to UTF-8-BOM",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    useEditorStore.setState({
      tabs: [makeTab({ imageDataUrl: "data:image/png;base64,AAAA" })],
    });
    rerender(
      <DropdownMenu trigger={<button type="button">Encoding</button>}>
        <EncodingMenuItems />
      </DropdownMenu>,
    );
    expect(
      (
        screen.getByRole("menuitem", {
          name: "Convert to ANSI (Windows-1252)",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });
});
