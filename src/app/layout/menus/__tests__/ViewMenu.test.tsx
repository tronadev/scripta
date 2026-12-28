import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

import { ViewMenu } from "../ViewMenu";
import { useEditorStore } from "../../../../features/tabs/store";
import {
  useSettingsStore,
  DEFAULT_SETTINGS,
} from "../../../../features/settings/store/settingsStore";
import { useSplitEditorStore } from "../../../../features/editor/store/splitEditorStore";
import type { useEditorCommands } from "../../../../features/editor/hooks/useEditorCommands";

const mockEditorCmds = {
  foldAll: vi.fn(),
  unfoldAll: vi.fn(),
} as unknown as ReturnType<typeof useEditorCommands>;

describe("ViewMenu", () => {
  beforeEach(() => {
    Object.defineProperty(window, "innerWidth", {
      value: 1440,
      writable: true,
      configurable: true,
    });
    useEditorStore.setState({
      tabs: [
        {
          id: "t1",
          name: "one.md",
          content: "1",
          savedContent: "1",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
        {
          id: "t2",
          name: "two.md",
          content: "2",
          savedContent: "2",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
      ],
      activeTabId: "t1",
      previewMode: "split",
    });
    useSplitEditorStore.setState({
      isSplitEditorOpen: false,
      secondaryTabId: null,
      activePaneId: "primary",
      splitRatio: 0.5,
    });
    useSettingsStore.setState({
      settings: { ...DEFAULT_SETTINGS, fontSize: 14 },
    });
  });

  it("toggles Split Editor (Side by Side) and closes it when switching to Preview Only", async () => {
    const user = userEvent.setup();
    render(<ViewMenu triggerClass="view-btn" editorCmds={mockEditorCmds} />);

    // Open View menu -> Panel Layout -> Split Editor (Side by Side)
    await user.click(screen.getByText("View"));
    fireEvent.mouseEnter(screen.getByText("Panel Layout").closest(".group\\/sub")!);
    fireEvent.click(
      screen.getByRole("menuitem", { name: /Split Editor \(Side by Side\)/i }),
    );

    expect(useSplitEditorStore.getState().isSplitEditorOpen).toBe(true);
    expect(useSplitEditorStore.getState().secondaryTabId).toBe("t2");

    // Reopen View menu -> Panel Layout -> Preview Only closes Split Editor
    await user.click(screen.getByText("View"));
    fireEvent.mouseEnter(screen.getByText("Panel Layout").closest(".group\\/sub")!);
    fireEvent.click(screen.getByRole("menuitem", { name: /Preview Only/i }));

    expect(useSplitEditorStore.getState().isSplitEditorOpen).toBe(false);
    expect(useEditorStore.getState().previewMode).toBe("preview-only");
  });

  it("adjusts and resets editor fontSize via zoom menu items", async () => {
    const user = userEvent.setup();
    render(<ViewMenu triggerClass="view-btn" editorCmds={mockEditorCmds} />);

    await user.click(screen.getByText("View"));
    await user.click(screen.getByText("Increase Font Size"));
    expect(useSettingsStore.getState().settings.fontSize).toBe(16);

    await user.click(screen.getByText("View"));
    await user.click(screen.getByText("Decrease Font Size"));
    expect(useSettingsStore.getState().settings.fontSize).toBe(14);

    useSettingsStore.setState({
      settings: { ...DEFAULT_SETTINGS, fontSize: 20 },
    });
    await user.click(screen.getByText("View"));
    await user.click(screen.getByText("Restore Default Zoom"));
    expect(useSettingsStore.getState().settings.fontSize).toBe(
      DEFAULT_SETTINGS.fontSize,
    );
  });
});
