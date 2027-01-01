import { describe, it, expect, vi, beforeEach } from "vitest";

const idbMocks = vi.hoisted(() => ({
  loadWorkspaces: vi.fn(),
  saveWorkspace: vi.fn().mockResolvedValue(undefined),
  deleteWorkspace: vi.fn().mockResolvedValue(undefined),
  saveActiveWorkspaceId: vi.fn().mockResolvedValue(undefined),
  loadActiveWorkspaceId: vi.fn(),
}));

vi.mock("../../../../core/utils/idbStorage", () => idbMocks);

import { useWorkspaceStore } from "../workspaceStore";
import type { FileTab } from "../../../../core/types/file.types";
import type { WorkspaceSession } from "../../../../core/types/workspace.types";

function makeTab(id: string, name = "file.md"): FileTab {
  return {
    id,
    name,
    content: "content",
    savedContent: "content",
    language: "markdown",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
  };
}

function makeWs(id: string, name: string, tabs: FileTab[] = []): WorkspaceSession {
  return {
    id,
    name,
    createdAt: 1000,
    updatedAt: 1000,
    activeTabId: tabs[0]?.id ?? null,
    tabs,
  };
}

describe("useWorkspaceStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    idbMocks.saveWorkspace.mockReset();
    idbMocks.saveWorkspace.mockResolvedValue(undefined);
    useWorkspaceStore.setState({
      workspaces: [],
      activeWorkspaceId: null,
      isLoading: true,
    });
  });

  it("creates a Default workspace when IndexedDB is empty", async () => {
    idbMocks.loadWorkspaces.mockResolvedValue([]);
    idbMocks.loadActiveWorkspaceId.mockResolvedValue(null);

    await useWorkspaceStore.getState().initWorkspaces({
      tabs: [makeTab("t1")],
      activeTabId: "t1",
    });

    const state = useWorkspaceStore.getState();
    expect(state.isLoading).toBe(false);
    expect(state.workspaces).toHaveLength(1);
    expect(state.workspaces[0].name).toBe("Default");
    expect(state.workspaces[0].tabs).toHaveLength(1);
    expect(idbMocks.saveWorkspace).toHaveBeenCalledTimes(1);
    expect(idbMocks.saveActiveWorkspaceId).toHaveBeenCalledWith(
      state.workspaces[0].id,
    );
  });

  it("recovers stored workspaces and repairs invalid activeWorkspaceId", async () => {
    const ws1 = makeWs("ws-1", "Alpha");
    const ws2 = makeWs("ws-2", "Beta");
    idbMocks.loadWorkspaces.mockResolvedValue([ws1, ws2]);
    idbMocks.loadActiveWorkspaceId.mockResolvedValue("non-existent");

    await useWorkspaceStore.getState().initWorkspaces();

    expect(useWorkspaceStore.getState().activeWorkspaceId).toBe("ws-1");
    expect(idbMocks.saveActiveWorkspaceId).toHaveBeenCalledWith("ws-1");
  });

  it("renames, updates info, and duplicates workspace with fresh tab IDs", async () => {
    const ws = makeWs("ws-1", "Original", [makeTab("tab-orig", "a.md")]);
    useWorkspaceStore.setState({
      workspaces: [ws],
      activeWorkspaceId: "ws-1",
      isLoading: false,
    });

    await useWorkspaceStore.getState().renameWorkspace("ws-1", "  Renamed  ");
    expect(useWorkspaceStore.getState().workspaces[0].name).toBe("Renamed");

    await useWorkspaceStore
      .getState()
      .updateWorkspaceInfo("ws-1", { description: "Updated desc" });
    expect(useWorkspaceStore.getState().workspaces[0].description).toBe(
      "Updated desc",
    );

    const copy = await useWorkspaceStore
      .getState()
      .duplicateWorkspace("ws-1", "Cloned");
    expect(copy.id).not.toBe("ws-1");
    expect(copy.name).toBe("Cloned");
    expect(copy.tabs[0].id).not.toBe("tab-orig");
    expect(copy.activeTabId).toBe(copy.tabs[0].id);
  });

  it("refuses deleting the last workspace and switches active on delete", async () => {
    const ws1 = makeWs("ws-1", "One");
    useWorkspaceStore.setState({
      workspaces: [ws1],
      activeWorkspaceId: "ws-1",
      isLoading: false,
    });

    await expect(
      useWorkspaceStore.getState().removeWorkspace("ws-1"),
    ).rejects.toThrow("Cannot delete the only workspace");

    const ws2 = makeWs("ws-2", "Two");
    useWorkspaceStore.setState({ workspaces: [ws1, ws2] });

    const next = await useWorkspaceStore.getState().removeWorkspace("ws-1");
    expect(next?.id).toBe("ws-2");
    expect(useWorkspaceStore.getState().activeWorkspaceId).toBe("ws-2");
    expect(idbMocks.deleteWorkspace).toHaveBeenCalledWith("ws-1");
  });

  it("appends tabs, persists snapshots, and marks workspace synced", async () => {
    const ws1 = makeWs("ws-1", "One");
    useWorkspaceStore.setState({
      workspaces: [ws1],
      activeWorkspaceId: "ws-1",
      isLoading: false,
    });

    await useWorkspaceStore
      .getState()
      .appendTabToWorkspace("ws-1", makeTab("t-new"));
    expect(useWorkspaceStore.getState().workspaces[0].tabs).toHaveLength(1);

    await useWorkspaceStore
      .getState()
      .persistActiveSnapshot({ tabs: [makeTab("t-snap")], activeTabId: "t-snap" });
    expect(useWorkspaceStore.getState().workspaces[0].activeTabId).toBe("t-snap");

    await useWorkspaceStore
      .getState()
      .markWorkspaceSynced("ws-1", "github", 1700000099999);
    expect(useWorkspaceStore.getState().workspaces[0].lastSyncedProvider).toBe(
      "github",
    );
    expect(useWorkspaceStore.getState().workspaces[0].lastSyncedAt).toBe(
      1700000099999,
    );
  });

  it("preserves concurrent baseRemoteRev update when persistActiveSnapshot awaits saveWorkspace", async () => {
    const ws = makeWs("ws-1", "One", [makeTab("t1"), makeTab("t2")]);
    ws.localRevision = 1;
    ws.syncMetaByProvider = {
      dropbox: {
        providerId: "dropbox",
        remotePath: "workspaces/ws-1.scripta.json",
        baseRemoteRev: "rev-1",
        lastSyncedAt: 1000,
        lastSyncedRevision: 1,
        status: "synced",
      },
    };
    useWorkspaceStore.setState({
      workspaces: [ws],
      activeWorkspaceId: "ws-1",
      isLoading: false,
    });

    let resolveFirstSave!: () => void;
    const firstSaveStarted = new Promise<void>((resolve) => {
      idbMocks.saveWorkspace.mockImplementationOnce(
        () =>
          new Promise<void>((res) => {
            resolveFirstSave = res;
            resolve();
          }),
      );
    });

    const snapPromise = useWorkspaceStore
      .getState()
      .persistActiveSnapshot({ tabs: [makeTab("t1")], activeTabId: "t1" });

    await firstSaveStarted;

    const metaPromise = useWorkspaceStore
      .getState()
      .updateWorkspaceSyncMeta("ws-1", "dropbox", {
        baseRemoteRev: "rev-2",
        lastSyncedRevision: 2,
        status: "synced",
      });

    resolveFirstSave();
    await Promise.all([snapPromise, metaPromise]);

    const finalWs = useWorkspaceStore.getState().workspaces[0];
    expect(finalWs.tabs.map((t) => t.id)).toEqual(["t1"]);
    expect(finalWs.syncMetaByProvider?.dropbox?.baseRemoteRev).toBe("rev-2");

    const lastSaved = idbMocks.saveWorkspace.mock.calls.at(-1)?.[0] as WorkspaceSession;
    expect(lastSaved.tabs.map((t) => t.id)).toEqual(["t1"]);
    expect(lastSaved.syncMetaByProvider?.dropbox?.baseRemoteRev).toBe("rev-2");
  });

  it("preserves new baseRemoteRev when tab deletion snapshot runs concurrently behind updateWorkspaceSyncMeta", async () => {
    const ws = makeWs("ws-1", "One", [makeTab("t1"), makeTab("t2")]);
    ws.localRevision = 1;
    ws.syncMetaByProvider = {
      dropbox: {
        providerId: "dropbox",
        remotePath: "workspaces/ws-1.scripta.json",
        baseRemoteRev: "rev-1",
        lastSyncedAt: 1000,
        lastSyncedRevision: 1,
        status: "synced",
      },
    };
    useWorkspaceStore.setState({
      workspaces: [ws],
      activeWorkspaceId: "ws-1",
      isLoading: false,
    });

    let resolveMetaSave!: () => void;
    const metaSaveStarted = new Promise<void>((resolve) => {
      idbMocks.saveWorkspace.mockImplementationOnce(
        () =>
          new Promise<void>((res) => {
            resolveMetaSave = res;
            resolve();
          }),
      );
    });

    const metaPromise = useWorkspaceStore
      .getState()
      .updateWorkspaceSyncMeta("ws-1", "dropbox", {
        baseRemoteRev: "rev-2",
        lastSyncedRevision: 1,
        status: "synced",
      });

    await metaSaveStarted;

    const removeTabPromise = useWorkspaceStore
      .getState()
      .persistActiveSnapshot({ tabs: [makeTab("t1")], activeTabId: "t1" });

    resolveMetaSave();
    await Promise.all([metaPromise, removeTabPromise]);

    const finalWs = useWorkspaceStore.getState().workspaces[0];
    expect(finalWs.tabs.map((t) => t.id)).toEqual(["t1"]);
    expect(finalWs.syncMetaByProvider?.dropbox?.baseRemoteRev).toBe("rev-2");

    const lastSaved = idbMocks.saveWorkspace.mock.calls.at(-1)?.[0] as WorkspaceSession;
    expect(lastSaved.tabs.map((t) => t.id)).toEqual(["t1"]);
    expect(lastSaved.syncMetaByProvider?.dropbox?.baseRemoteRev).toBe("rev-2");
  });

  it("does not jam subsequent queued writes after a rejected saveWorkspace", async () => {
    const ws = makeWs("ws-1", "One", [makeTab("t1")]);
    useWorkspaceStore.setState({
      workspaces: [ws],
      activeWorkspaceId: "ws-1",
      isLoading: false,
    });

    idbMocks.saveWorkspace.mockRejectedValueOnce(new Error("IDB quota exceeded"));

    await expect(
      useWorkspaceStore
        .getState()
        .persistActiveSnapshot({ tabs: [makeTab("t-fail")], activeTabId: "t-fail" }),
    ).rejects.toThrow("IDB quota exceeded");

    await useWorkspaceStore
      .getState()
      .persistActiveSnapshot({ tabs: [makeTab("t-ok")], activeTabId: "t-ok" });

    expect(useWorkspaceStore.getState().workspaces[0].activeTabId).toBe("t-ok");
  });
});
