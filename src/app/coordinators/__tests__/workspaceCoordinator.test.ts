import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../core/utils/idbStorage", () => ({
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

import { useEditorStore } from "../../../features/tabs/store";
import { useWorkspaceStore } from "../../../features/workspace/store/workspaceStore";
import { workspaceCoordinator } from "../workspaceCoordinator";

describe("workspaceCoordinator", () => {
  beforeEach(() => {
    workspaceCoordinator.dispose();
    useEditorStore.setState({
      tabs: [
        {
          id: "tab-a",
          name: "alpha.md",
          content: "# Alpha",
          savedContent: "# Alpha",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
          previewType: "markdown",
        },
        {
          id: "tab-b",
          name: "beta.md",
          content: "# Beta",
          savedContent: "# Beta",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
          previewType: "markdown",
        },
      ],
      tabGroups: [],
      activeTabId: "tab-a",
      recentTabIds: ["tab-a"],
    });
    useWorkspaceStore.setState({
      workspaces: [],
      activeWorkspaceId: null,
      isLoading: false,
    });
  });

  it("initializes default workspace from active editor snapshot", async () => {
    await workspaceCoordinator.init();
    const { workspaces, activeWorkspaceId } = useWorkspaceStore.getState();
    expect(workspaces).toHaveLength(1);
    expect(activeWorkspaceId).toBe(workspaces[0].id);
    expect(workspaces[0].tabs).toHaveLength(2);
  });

  it("switches workspaces and preserves tab state per workspace", async () => {
    await workspaceCoordinator.init();
    const firstId = useWorkspaceStore.getState().activeWorkspaceId!;

    const second = await workspaceCoordinator.createWorkspace("Second");
    expect(useWorkspaceStore.getState().activeWorkspaceId).toBe(second.id);
    expect(useEditorStore.getState().tabs).toHaveLength(1);
    expect(useEditorStore.getState().tabs[0].name).toBe("welcome.md");

    await workspaceCoordinator.switchWorkspace(firstId);
    expect(useWorkspaceStore.getState().activeWorkspaceId).toBe(firstId);
    expect(useEditorStore.getState().tabs.map((t) => t.id)).toEqual([
      "tab-a",
      "tab-b",
    ]);
  });

  it("moves a tab to another workspace without circular imports", async () => {
    await workspaceCoordinator.init();
    const firstId = useWorkspaceStore.getState().activeWorkspaceId!;
    const second = await workspaceCoordinator.createWorkspace("Target");

    await workspaceCoordinator.switchWorkspace(firstId);
    await workspaceCoordinator.moveTabToWorkspace("tab-b", second.id);

    expect(useEditorStore.getState().tabs.map((t) => t.id)).toEqual(["tab-a"]);
    const updatedTarget = useWorkspaceStore
      .getState()
      .workspaces.find((w) => w.id === second.id)!;
    expect(updatedTarget.tabs.some((t) => t.id === "tab-b")).toBe(true);
  });
});
