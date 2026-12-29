import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  clearSessionTabs: vi.fn().mockResolvedValue(undefined),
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
import { useSettingsStore } from "../../../features/settings/store/settingsStore";
import { resetCapturedDocumentTitle } from "../../../features/workspace/utils/workspaceUrl";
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

  it("encrypts, locks with zero-leak editor wipe, unlocks with recovery key, changes password, and disables vault", async () => {
    await workspaceCoordinator.init();
    const wsId = useWorkspaceStore.getState().activeWorkspaceId!;

    const { recoveryKey } = await workspaceCoordinator.enableWorkspaceEncryption(
      wsId,
      "secret-pass-1",
      { iterations: 1000 },
    );

    const encryptedWs = useWorkspaceStore
      .getState()
      .workspaces.find((w) => w.id === wsId)!;
    expect(encryptedWs.vault).toBeDefined();
    expect(encryptedWs.encryptedPayload).toBeDefined();
    expect(encryptedWs.tabs).toEqual([]);
    expect(encryptedWs.tabCount).toBe(2);

    // Lock clears editor tabs completely and blocks creating new tabs
    await workspaceCoordinator.lockWorkspace(wsId);
    expect(workspaceCoordinator.isWorkspaceLocked(wsId)).toBe(true);
    expect(useEditorStore.getState().tabs).toHaveLength(0);
    useEditorStore.getState().createTab("blocked.md", "nope");
    expect(useEditorStore.getState().tabs).toHaveLength(0);

    // Unlock via recovery key restores exact tabs
    await workspaceCoordinator.unlockWorkspace(wsId, recoveryKey, "recovery");
    expect(workspaceCoordinator.isWorkspaceLocked(wsId)).toBe(false);
    expect(useEditorStore.getState().tabs.map((t) => t.id)).toEqual([
      "tab-a",
      "tab-b",
    ]);

    // Change password and disable encryption
    await workspaceCoordinator.changeWorkspacePassword(
      wsId,
      "secret-pass-1",
      "secret-pass-2",
    );
    await expect(
      workspaceCoordinator.disableWorkspaceEncryption(wsId, "secret-pass-1"),
    ).rejects.toThrow(/Incorrect master password/i);

    await workspaceCoordinator.disableWorkspaceEncryption(wsId, "secret-pass-2");
    const plainWs = useWorkspaceStore
      .getState()
      .workspaces.find((w) => w.id === wsId)!;
    expect(plainWs.vault).toBeUndefined();
    expect(plainWs.encryptedPayload).toBeUndefined();
    expect(plainWs.tabs).toHaveLength(2);
  });

  it("syncs ?ws= query param on switch and handles browser Back/Forward popstate when enabled", async () => {
    document.title = "Scripta Default";
    resetCapturedDocumentTitle();
    useSettingsStore.setState((s) => ({
      settings: { ...s.settings, syncWorkspaceUrlAndTitle: true },
    }));
    window.history.replaceState({}, "", "/");
    await workspaceCoordinator.init();
    const firstId = useWorkspaceStore.getState().activeWorkspaceId!;
    expect(new URLSearchParams(window.location.search).get("ws")).toBe(firstId);
    expect(document.title).toBe("Scripta - Default");

    const second = await workspaceCoordinator.createWorkspace("Second");
    expect(new URLSearchParams(window.location.search).get("ws")).toBe(
      second.id,
    );
    expect(document.title).toBe("Scripta - Second");

    // Rename updates tab title reactively
    await useWorkspaceStore.getState().renameWorkspace(second.id, "Renamed");
    expect(document.title).toBe("Scripta - Renamed");

    // Back/Forward navigates without pushing a new entry
    const historyLenBeforePop = window.history.length;
    window.history.replaceState({}, "", `/?ws=${firstId}`);
    window.dispatchEvent(new PopStateEvent("popstate"));

    await vi.waitFor(() => {
      expect(useWorkspaceStore.getState().activeWorkspaceId).toBe(firstId);
    });
    expect(window.history.length).toBe(historyLenBeforePop);
    expect(document.title).toBe("Scripta - Default");

    // popstate to a deleted/unknown workspace repairs URL back to active workspace
    window.history.replaceState({}, "", "/?ws=missing-id");
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(new URLSearchParams(window.location.search).get("ws")).toBe(firstId);

    // Turning setting off clears ?ws= and restores default title
    useSettingsStore.setState((s) => ({
      settings: { ...s.settings, syncWorkspaceUrlAndTitle: false },
    }));
    expect(new URLSearchParams(window.location.search).get("ws")).toBeNull();
    expect(document.title).toBe("Scripta Default");
  });

  it("leaves URL untouched when syncWorkspaceUrlAndTitle setting is disabled", async () => {
    useSettingsStore.setState((s) => ({
      settings: { ...s.settings, syncWorkspaceUrlAndTitle: false },
    }));
    window.history.replaceState({}, "", "/");
    await workspaceCoordinator.init();
    expect(new URLSearchParams(window.location.search).get("ws")).toBeNull();

    await workspaceCoordinator.createWorkspace("Second");
    expect(new URLSearchParams(window.location.search).get("ws")).toBeNull();
  });
});
