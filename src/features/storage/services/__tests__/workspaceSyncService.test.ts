import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../../core/utils/idbStorage", () => ({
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

vi.mock("../../../../core/persistence", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../../../core/persistence")>();
  return {
    ...actual,
    localSnapshotRepository: {
      saveSnapshot: vi.fn().mockResolvedValue({
        id: "snap-1",
        workspaceId: "local-id",
        workspaceName: "Shared Name",
        reason: "pre-restore",
        createdAt: Date.now(),
        tabCount: 1,
        isEncrypted: false,
        snapshot: {
          id: "local-id",
          name: "Shared Name",
          createdAt: 1,
          updatedAt: 1,
          activeTabId: null,
          tabs: [],
        },
      }),
      listSnapshots: vi.fn().mockResolvedValue([]),
      deleteSnapshot: vi.fn().mockResolvedValue(undefined),
      deleteByWorkspace: vi.fn().mockResolvedValue(undefined),
    },
  };
});

import { WorkspaceSyncService } from "../workspaceSyncService";
import { CloudStorageError, type CloudStorageAdapter, type StorageItem } from "../../types/storage.types";
import type { WorkspaceSession } from "../../../../core/types/workspace.types";
import { useWorkspaceStore } from "../../../workspace/store/workspaceStore";
import { workspaceCoordinator } from "../../../../app/coordinators/workspaceCoordinator";
import { localSnapshotRepository } from "../../../../core/persistence";
import { workspaceSyncEngine } from "../../engine/workspaceSyncEngine";

class InMemoryCloudAdapter implements CloudStorageAdapter {
  readonly providerId = "github";
  readonly name = "InMemory";
  files = new Map<string, string>();

  async isAuthenticated(): Promise<boolean> {
    return true;
  }
  async disconnect(): Promise<void> {}
  async readFile(path: string): Promise<string> {
    const val = this.files.get(path);
    if (val === undefined) throw new Error(`File not found: ${path}`);
    return val;
  }
  async readFileWithMeta(path: string) {
    const content = await this.readFile(path);
    return { content, rev: `rev-${content.length}` };
  }
  async writeFile(
    path: string,
    content: string,
    options?: { expectedRev?: string },
  ) {
    const existing = this.files.get(path);
    const existingRev = existing ? `rev-${existing.length}` : undefined;
    if (options?.expectedRev && existingRev && existingRev !== options.expectedRev) {
      throw new CloudStorageError("CONFLICT", "Remote rev mismatch");
    }
    this.files.set(path, content);
    return {
      rev: `rev-${content.length}`,
      updatedAt: Date.now(),
      size: content.length,
    };
  }
  async deleteFile(path: string): Promise<void> {
    this.files.delete(path);
  }
  async listFiles(folderPath = ""): Promise<StorageItem[]> {
    const prefix = folderPath ? `${folderPath}/` : "";
    return Array.from(this.files.entries())
      .filter(([path]) => path.startsWith(prefix))
      .map(([path, content]) => ({
        id: path,
        rev: `rev-${content.length}`,
        name: path.slice(prefix.length),
        path,
        type: "file" as const,
        size: content.length,
      }));
  }
}

function createWorkspace(overrides: Partial<WorkspaceSession> = {}): WorkspaceSession {
  return {
    id: "12345678-1234-1234-1234-1234567890ab",
    name: "My Project",
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    localRevision: 1,
    activeTabId: "tab-1",
    tabs: [
      {
        id: "tab-1",
        name: "note.md",
        content: "# Note",
        savedContent: "# Note",
        language: "markdown",
        isModified: false,
        encoding: "UTF-8",
        lineEnding: "LF",
      },
    ],
    ...overrides,
  };
}

describe("WorkspaceSyncService (Facade)", () => {
  let service: WorkspaceSyncService;
  let adapter: InMemoryCloudAdapter;

  beforeEach(() => {
    vi.restoreAllMocks();
    service = new WorkspaceSyncService();
    adapter = new InMemoryCloudAdapter();
    useWorkspaceStore.setState({
      workspaces: [],
      activeWorkspaceId: null,
      isLoading: false,
    });
  });

  it("uploads canonical v2 envelope, updates per-provider syncMeta, and lists cleanly", async () => {
    const ws = createWorkspace();
    useWorkspaceStore.setState({ workspaces: [ws] });

    const res = await service.uploadWorkspace(adapter, ws);
    expect(res.remotePath).toBe(`workspaces/${ws.id}.scripta.json`);

    const list = await service.listRemoteWorkspaces(adapter);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      name: "My Project",
      workspaceId: ws.id,
      schemaVersion: 2,
      tabCount: 1,
    });

    const updatedWs = useWorkspaceStore.getState().workspaces[0];
    expect(updatedWs.syncMetaByProvider?.github?.baseRemoteRev).toBe(
      res.remoteRev,
    );
  });

  it("delegates conflicts to injected resolver and saves local snapshot before overwrite", async () => {
    const localWs = createWorkspace({ id: "local-id", name: "Shared Name" });
    const remoteWs = createWorkspace({ id: "remote-id", name: "shared name" });
    useWorkspaceStore.setState({ workspaces: [localWs] });

    adapter.files.set("workspaces/remote.json", JSON.stringify(remoteWs));
    const applySpy = vi
      .spyOn(workspaceCoordinator, "applyWorkspaceSession")
      .mockResolvedValue(remoteWs);

    const cancelled = await service.restoreWorkspace(
      adapter,
      "workspaces/remote.json",
      { resolveConflict: async () => "cancel" },
    );
    expect(cancelled).toBeNull();
    expect(applySpy).not.toHaveBeenCalled();

    await service.restoreWorkspace(adapter, "workspaces/remote.json", {
      resolveConflict: async () => "copy",
    });
    expect(applySpy).toHaveBeenCalledWith(
      expect.objectContaining({ name: "shared name (Cloud Copy)" }),
      false,
    );

    await service.restoreWorkspace(adapter, "workspaces/remote.json", {
      resolveConflict: async () => "overwrite",
    });
    expect(applySpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "local-id" }),
      false,
    );
  });

  it("fetches comparison snapshot and resolves conflict with CAS without touching local on stale rev", async () => {
    const localWs = createWorkspace({
      tabs: [
        {
          id: "tab-1",
          name: "note.md",
          content: "local change",
          savedContent: "local change",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
      ],
    });
    useWorkspaceStore.setState({ workspaces: [localWs], activeWorkspaceId: null });

    const remoteWs = createWorkspace({
      tabs: [
        {
          id: "tab-1",
          name: "note.md",
          content: "remote change",
          savedContent: "remote change",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
      ],
    });
    const uploaded = await workspaceSyncEngine.uploadWorkspace(adapter, remoteWs);

    const snap = await service.fetchRemoteWorkspaceForConflict(
      adapter,
      localWs,
      uploaded.remotePath,
    );
    expect(snap.localContent.tabs[0].content).toBe("local change");
    expect(snap.remoteContent.tabs[0].content).toBe("remote change");
    expect(snap.fetchedRemoteRev).toBe(uploaded.remoteRev);

    const applySpy = vi
      .spyOn(workspaceCoordinator, "applyWorkspaceSession")
      .mockImplementation(async (ws) => ws);
    const saveSnapSpy = vi.spyOn(localSnapshotRepository, "saveSnapshot");

    // Simulate another device pushing between open and Apply -> must throw CONFLICT & NOT mutate local
    await adapter.writeFile(
      uploaded.remotePath,
      JSON.stringify({ ...remoteWs, name: "Edited Elsewhere" }),
    );
    await expect(
      service.resolveWorkspaceConflict(adapter, localWs, {
        mergedContent: snap.localContent,
        fetchedRemoteRev: snap.fetchedRemoteRev,
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(applySpy).not.toHaveBeenCalled();

    // Reload fresh rev and apply -> uploads FIRST, saves safety snapshot, then applies
    const freshSnap = await service.fetchRemoteWorkspaceForConflict(
      adapter,
      localWs,
      uploaded.remotePath,
    );
    const resolved = await service.resolveWorkspaceConflict(adapter, localWs, {
      mergedContent: freshSnap.localContent,
      fetchedRemoteRev: freshSnap.fetchedRemoteRev,
    });
    expect(resolved.tabHashes["tab-1"]).toBeTruthy();
    expect(saveSnapSpy).toHaveBeenCalledWith(
      localWs.id,
      "pre-restore",
      expect.anything(),
    );
    expect(applySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        id: localWs.id,
        syncMetaByProvider: expect.objectContaining({
          github: expect.objectContaining({
            status: "synced",
            baseRemoteRev: resolved.remoteRev,
            lastSyncedTabHashes: resolved.tabHashes,
          }),
        }),
      }),
      false,
    );
  });
});
