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

import { WorkspaceSyncService } from "../workspaceSyncService";
import type { CloudStorageAdapter, StorageItem } from "../../types/storage.types";
import type { WorkspaceSession } from "../../../../core/types/workspace.types";
import { useWorkspaceStore } from "../../../workspace/store/workspaceStore";
import { workspaceCoordinator } from "../../../../app/coordinators/workspaceCoordinator";

class InMemoryCloudAdapter implements CloudStorageAdapter {
  readonly providerId = "github" as const;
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
  async writeFile(path: string, content: string) {
    this.files.set(path, content);
    return { rev: `rev-${content.length}`, updatedAt: Date.now(), size: content.length };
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

describe("WorkspaceSyncService", () => {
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

  it("uploads plaintext workspace, strips fileHandle, and cleans up old remote versions", async () => {
    const ws = createWorkspace({
      tabs: [
        {
          id: "tab-1",
          name: "a.md",
          content: "hello",
          savedContent: "hello",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
          fileHandle: {} as FileSystemFileHandle,
        },
      ],
    });

    const firstPath = await service.uploadWorkspace(
      adapter,
      ws,
      { isEncrypted: false },
      1700000001000,
    );
    expect(firstPath).toBe(
      `workspaces/My_Project__1tabs__1700000001000__${ws.id}.json`,
    );

    const saved = JSON.parse(await adapter.readFile(firstPath)) as WorkspaceSession;
    expect(saved.tabs[0].fileHandle).toBeUndefined();

    const secondPath = await service.uploadWorkspace(
      adapter,
      { ...ws, name: "Renamed Project" },
      { isEncrypted: false },
      1700000002000,
    );
    expect(adapter.files.has(firstPath)).toBe(false);
    expect(adapter.files.has(secondPath)).toBe(true);
  });

  it("requires password when encrypting and round-trips encrypted workspace", async () => {
    const ws = createWorkspace();

    await expect(
      service.uploadWorkspace(adapter, ws, { isEncrypted: true, password: "   " }),
    ).rejects.toThrow("Master Password");

    const path = await service.uploadWorkspace(
      adapter,
      ws,
      { isEncrypted: true, password: "strong-password" },
      1700000005000,
    );
    expect(path.endsWith(".enc")).toBe(true);

    await expect(service.restoreWorkspace(adapter, path)).rejects.toThrow(
      "encrypted",
    );

    const applySpy = vi
      .spyOn(workspaceCoordinator, "applyWorkspaceSession")
      .mockResolvedValue(ws);

    const restored = await service.restoreWorkspace(
      adapter,
      path,
      "strong-password",
    );
    expect(restored).toEqual(ws);
    expect(applySpy).toHaveBeenCalledWith(
      expect.objectContaining({ id: ws.id, name: ws.name }),
      false,
    );
  });

  it("lists and parses metadata across all legacy and current filename formats", async () => {
    const uuid = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
    adapter.files.set(
      `workspaces/Alpha_Doc__3tabs__1710000000000__${uuid}.json`,
      "{}",
    );
    adapter.files.set("workspaces/Beta__2tabs__id-beta.enc", "{}");
    adapter.files.set("workspaces/Gamma__id-gamma.json", "{}");
    adapter.files.set(`workspaces/Legacy_Ws_${uuid}.json`, "{}");
    adapter.files.set("workspaces/ignored.txt", "skip me");

    const list = await service.listRemoteWorkspaces(adapter);
    expect(list).toHaveLength(4);

    const alpha = list.find((i) => i.name === "Alpha Doc");
    expect(alpha).toMatchObject({
      workspaceId: uuid,
      tabCount: 3,
      updatedAt: 1710000000000,
      isEncrypted: false,
    });

    const beta = list.find((i) => i.name === "Beta");
    expect(beta).toMatchObject({
      workspaceId: "id-beta",
      tabCount: 2,
      isEncrypted: true,
    });

    expect(list.find((i) => i.name === "Gamma")?.workspaceId).toBe("id-gamma");
    expect(list.find((i) => i.name === "Legacy Ws")?.workspaceId).toBe(uuid);
  });

  it("handles corrupted JSON and invalid workspace payloads on restore", async () => {
    adapter.files.set("workspaces/bad.json", "{broken");
    await expect(
      service.restoreWorkspace(adapter, "workspaces/bad.json"),
    ).rejects.toThrow("Invalid or corrupted");

    adapter.files.set("workspaces/invalid.json", JSON.stringify({ foo: "bar" }));
    await expect(
      service.restoreWorkspace(adapter, "workspaces/invalid.json"),
    ).rejects.toThrow("valid Scripta Workspace");
  });

  it("delegates conflicts to injected resolver for cancel, copy, and overwrite", async () => {
    const localWs = createWorkspace({ id: "local-id", name: "Shared Name" });
    const remoteWs = createWorkspace({ id: "remote-id", name: "shared name" });
    useWorkspaceStore.setState({ workspaces: [localWs] });

    adapter.files.set("workspaces/remote.json", JSON.stringify(remoteWs));
    const applySpy = vi
      .spyOn(workspaceCoordinator, "applyWorkspaceSession")
      .mockResolvedValue(remoteWs);

    // Cancel
    const cancelled = await service.restoreWorkspace(
      adapter,
      "workspaces/remote.json",
      undefined,
      async () => "cancel",
    );
    expect(cancelled).toBeNull();
    expect(applySpy).not.toHaveBeenCalled();

    // Copy
    await service.restoreWorkspace(
      adapter,
      "workspaces/remote.json",
      undefined,
      async () => "copy",
    );
    expect(applySpy).toHaveBeenCalledWith(
      expect.objectContaining({ id: "remote-id" }),
      true,
    );

    // Overwrite keeps existing local ID
    await service.restoreWorkspace(
      adapter,
      "workspaces/remote.json",
      undefined,
      async () => "overwrite",
    );
    expect(applySpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "local-id" }),
      false,
    );
  });
});
