import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
  loadWorkspaces: vi.fn().mockResolvedValue([]),
  saveWorkspace: vi.fn().mockResolvedValue(undefined),
  deleteWorkspace: vi.fn().mockResolvedValue(undefined),
  saveActiveWorkspaceId: vi.fn().mockResolvedValue(undefined),
  loadActiveWorkspaceId: vi.fn().mockResolvedValue(null),
}));

import { TabContextMenu } from "../TabContextMenu";
import { useEditorStore } from "../../store";
import { useSplitEditorStore } from "../../../editor/store/splitEditorStore";
import { useUiStore } from "../../../../app/store/uiStore";
import { useSettingsStore, DEFAULT_SETTINGS } from "../../../settings/store/settingsStore";
import type { FileTab } from "../../../../core/types/file.types";

function makeTab(id: string, name: string): FileTab {
  return {
    id,
    name,
    content: "hello",
    savedContent: "hello",
    language: "markdown",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
  };
}

describe("TabContextMenu", () => {
  const tabA = makeTab("tab-a", "alpha.md");
  const tabB = makeTab("tab-b", "beta.md");

  beforeEach(() => {
    Object.defineProperty(window, "innerWidth", {
      value: 1440,
      writable: true,
      configurable: true,
    });
    useEditorStore.setState({
      tabs: [tabA, tabB],
      activeTabId: "tab-a",
      recentTabIds: ["tab-a"],
      tabGroups: [],
    });
    useSplitEditorStore.setState({
      isSplitEditorOpen: false,
      secondaryTabId: null,
      activePaneId: "primary",
      splitRatio: 0.5,
    });
    useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
  });

  it("pins, locks, and closes a tab via menu actions", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    const { rerender } = render(
      <TabContextMenu tab={tabA} x={100} y={100} onClose={onClose} />,
    );

    await user.click(screen.getByText("Pin"));
    expect(
      useEditorStore.getState().tabs.find((t) => t.id === "tab-a")?.isPinned,
    ).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(<TabContextMenu tab={tabA} x={100} y={100} onClose={onClose} />);
    await user.click(screen.getByText("Lock (Read-Only)"));
    expect(
      useEditorStore.getState().tabs.find((t) => t.id === "tab-a")?.isLocked,
    ).toBe(true);

    rerender(<TabContextMenu tab={tabB} x={100} y={100} onClose={onClose} />);
    await user.click(screen.getByText("Close"));
    expect(useEditorStore.getState().tabs.map((t) => t.id)).toEqual(["tab-a"]);
  });

  it("opens the selected tab in Split Editor", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(<TabContextMenu tab={tabB} x={100} y={100} onClose={onClose} />);
    await user.click(screen.getByText("Open in Split Editor"));

    expect(useSplitEditorStore.getState().isSplitEditorOpen).toBe(true);
    expect(useSplitEditorStore.getState().secondaryTabId).toBe("tab-b");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("opens Tab Information for the clicked tab without switching active tab", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(<TabContextMenu tab={tabB} x={100} y={100} onClose={onClose} />);
    await user.click(screen.getByText("Tab Information"));

    expect(useUiStore.getState().openModals.tabInfo).toBe(true);
    expect(useUiStore.getState().tabInfoTabId).toBe("tab-b");
    expect(useEditorStore.getState().activeTabId).toBe("tab-a");
    expect(onClose).toHaveBeenCalledTimes(1);

    useUiStore.getState().closeModal("tabInfo");
    expect(useUiStore.getState().tabInfoTabId).toBeNull();
  });

  it("omits Tab Bar Position from individual tab context menu", () => {
    const onClose = vi.fn();

    render(<TabContextMenu tab={tabA} x={100} y={100} onClose={onClose} />);
    expect(screen.queryByText("Tab Bar Position")).toBeNull();
  });
});
