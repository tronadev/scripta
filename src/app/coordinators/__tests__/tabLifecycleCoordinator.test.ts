import { describe, it, expect, vi, beforeEach } from "vitest";

const dialogMocks = vi.hoisted(() => ({
  confirm: vi.fn<() => Promise<boolean>>(),
}));

vi.mock("../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

vi.mock("../../../shared/dialog/dialogStore", () => ({
  dialog: dialogMocks,
}));

import { tabLifecycleCoordinator } from "../tabLifecycleCoordinator";
import { useEditorStore } from "../../../features/tabs/store";
import type { FileTab } from "../../../core/types/file.types";

function makeTab(id: string, isModified: boolean): FileTab {
  return {
    id,
    name: `${id}.md`,
    content: isModified ? "dirty" : "clean",
    savedContent: "clean",
    language: "markdown",
    isModified,
    encoding: "UTF-8",
    lineEnding: "LF",
  };
}

describe("tabLifecycleCoordinator", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useEditorStore.setState({
      tabs: [makeTab("clean", false), makeTab("dirty", true)],
      activeTabId: "clean",
      recentTabIds: ["clean"],
      tabGroups: [],
    });
  });

  it("closes a clean active tab immediately without prompting", async () => {
    await tabLifecycleCoordinator.closeActiveTabWithConfirm();

    expect(dialogMocks.confirm).not.toHaveBeenCalled();
    expect(useEditorStore.getState().tabs.map((t) => t.id)).toEqual(["dirty"]);
  });

  it("prompts before closing a modified active tab and respects cancel/confirm", async () => {
    useEditorStore.setState({ activeTabId: "dirty" });
    dialogMocks.confirm
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    await tabLifecycleCoordinator.closeActiveTabWithConfirm();
    expect(dialogMocks.confirm).toHaveBeenCalledTimes(1);
    expect(useEditorStore.getState().tabs.map((t) => t.id)).toContain("dirty");

    await tabLifecycleCoordinator.closeActiveTabWithConfirm();
    expect(useEditorStore.getState().tabs.map((t) => t.id)).not.toContain(
      "dirty",
    );
  });

  it("handles closeAllTabsWithConfirm for both clean and dirty tab sets", async () => {
    dialogMocks.confirm
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    await tabLifecycleCoordinator.closeAllTabsWithConfirm();
    expect(dialogMocks.confirm).toHaveBeenCalledTimes(1);
    expect(useEditorStore.getState().tabs).toHaveLength(2);

    await tabLifecycleCoordinator.closeAllTabsWithConfirm();
    expect(useEditorStore.getState().tabs).toHaveLength(1);
    expect(useEditorStore.getState().tabs[0].name).toBe("new 1");

    // Clean set closes without prompting
    useEditorStore.setState({
      tabs: [makeTab("c1", false)],
      activeTabId: "c1",
    });
    dialogMocks.confirm.mockClear();
    await tabLifecycleCoordinator.closeAllTabsWithConfirm();
    expect(dialogMocks.confirm).not.toHaveBeenCalled();
    expect(useEditorStore.getState().tabs).toHaveLength(1);
    expect(useEditorStore.getState().tabs[0].name).toBe("new 1");
  });
});
