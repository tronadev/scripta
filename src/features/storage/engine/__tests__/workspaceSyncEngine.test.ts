import { describe, it, expect } from "vitest";
import { createVaultKeyConfig } from "../../../../core/utils/cryptoUtils";
import type { WorkspaceSession } from "../../../../core/types/workspace.types";
import {
  CloudStorageError,
  type CloudStorageAdapter,
  type StorageItem,
} from "../../types/storage.types";
import { WorkspaceSyncEngine } from "../workspaceSyncEngine";
import { getCanonicalWorkspacePath } from "../envelope";

class MockCasCloudAdapter implements CloudStorageAdapter {
  readonly providerId = "github";
  readonly name = "MockCAS";
  files = new Map<string, { content: string; rev: string }>();
  failNextWriteWith?: Error;
  deleteCalls: string[] = [];
  writeCount = 0;

  async isAuthenticated(): Promise<boolean> {
    return true;
  }
  async disconnect(): Promise<void> {}
  async readFile(path: string): Promise<string> {
    const entry = this.files.get(path);
    if (!entry) throw new CloudStorageError("NOT_FOUND", `Missing ${path}`);
    return entry.content;
  }
  async readFileWithMeta(path: string) {
    const entry = this.files.get(path);
    if (!entry) throw new CloudStorageError("NOT_FOUND", `Missing ${path}`);
    return { content: entry.content, rev: entry.rev };
  }
  async writeFile(
    path: string,
    content: string,
    options?: { expectedRev?: string },
  ) {
    this.writeCount += 1;
    if (this.failNextWriteWith) {
      const err = this.failNextWriteWith;
      this.failNextWriteWith = undefined;
      throw err;
    }
    const existing = this.files.get(path);
    if (
      options?.expectedRev &&
      existing &&
      existing.rev !== options.expectedRev
    ) {
      throw new CloudStorageError("CONFLICT", "SHA mismatch");
    }
    const nextRev = `rev-${this.writeCount}`;
    this.files.set(path, { content, rev: nextRev });
    return { rev: nextRev, updatedAt: Date.now(), size: content.length };
  }
  async deleteFile(path: string): Promise<void> {
    this.deleteCalls.push(path);
    this.files.delete(path);
  }
  async listFiles(folderPath = ""): Promise<StorageItem[]> {
    const prefix = folderPath ? `${folderPath}/` : "";
    return Array.from(this.files.entries())
      .filter(([path]) => path.startsWith(prefix))
      .map(([path, entry]) => ({
        id: entry.rev,
        rev: entry.rev,
        name: path.slice(prefix.length),
        path,
        type: "file" as const,
        size: entry.content.length,
      }));
  }
}

function makeWs(overrides: Partial<WorkspaceSession> = {}): WorkspaceSession {
  return {
    id: "ws-alpha",
    name: "Ghi chú cá nhân",
    createdAt: 1000,
    updatedAt: 2000,
    localRevision: 1,
    activeTabId: "t1",
    tabs: [
      {
        id: "t1",
        name: "note.md",
        content: "hello",
        savedContent: "hello",
        language: "markdown",
        isModified: false,
        encoding: "UTF-8",
        lineEnding: "LF",
      },
    ],
    ...overrides,
  };
}

describe("WorkspaceSyncEngine", () => {
  it("writes canonical v2 path FIRST and only deletes legacy files AFTER write succeeds", async () => {
    const engine = new WorkspaceSyncEngine();
    const adapter = new MockCasCloudAdapter();
    const legacyPath = "workspaces/Old_Name__1tabs__1700000000000__ws-alpha.json";
    const unrelatedPath = "workspaces/ws-alpha-extra.scripta.json";
    adapter.files.set(legacyPath, { content: "{}", rev: "old" });
    adapter.files.set(unrelatedPath, { content: "{}", rev: "keep" });

    // Simulate failed write -> legacy file MUST survive!
    adapter.failNextWriteWith = new CloudStorageError("NETWORK", "Offline");
    await expect(engine.uploadWorkspace(adapter, makeWs())).rejects.toThrow(
      "Offline",
    );
    expect(adapter.files.has(legacyPath)).toBe(true);
    expect(adapter.deleteCalls).toEqual([]);

    // Successful write -> canonical created, exact legacy deleted, unrelated untouched
    const legacyTab = {
      ...makeWs().tabs[0],
      rawBuffer: new Uint8Array([65, 66]),
    } as unknown as WorkspaceSession["tabs"][number];
    const res = await engine.uploadWorkspace(
      adapter,
      makeWs({ tabs: [legacyTab] }),
    );
    const uploaded = JSON.parse(adapter.files.get(res.remotePath)!.content);
    expect("rawBuffer" in uploaded.payload.tabs[0]).toBe(false);
    expect(res.remotePath).toBe(getCanonicalWorkspacePath("ws-alpha"));
    expect(adapter.files.has(res.remotePath)).toBe(true);
    expect(adapter.files.has(legacyPath)).toBe(false);
    expect(adapter.files.has(unrelatedPath)).toBe(true);
  });

  it("skips upload when contentHash is unchanged and detects CAS conflict on remote mismatch", async () => {
    const engine = new WorkspaceSyncEngine();
    const adapter = new MockCasCloudAdapter();
    const ws = makeWs();

    const first = await engine.uploadWorkspace(adapter, ws);
    const syncedWs: WorkspaceSession = {
      ...ws,
      syncMetaByProvider: {
        github: {
          providerId: "github",
          remotePath: first.remotePath,
          baseRemoteRev: first.remoteRev,
          lastSyncedAt: first.syncedAt,
          lastSyncedRevision: first.revisionAtStart,
          lastSyncedHash: first.contentHash,
          status: "synced",
        },
      },
    };

    const writeCountBefore = adapter.writeCount;
    const skipped = await engine.uploadWorkspace(adapter, syncedWs);
    expect(skipped.skippedNoChange).toBe(true);
    expect(adapter.writeCount).toBe(writeCountBefore);

    // Another device updates the remote file -> CAS must throw CONFLICT
    adapter.files.set(first.remotePath, { content: "{}", rev: "remote-other" });
    const modifiedWs: WorkspaceSession = {
      ...syncedWs,
      localRevision: 2,
      tabs: [{ ...ws.tabs[0], content: "local edit" }],
    };
    await expect(engine.uploadWorkspace(adapter, modifiedWs)).rejects.toMatchObject({
      code: "CONFLICT",
    });

    // Explicit expectedRevOverride matching current remote rev succeeds
    expect(first.tabHashes.t1).toBeTruthy();
    const overridden = await engine.uploadWorkspace(adapter, modifiedWs, {
      expectedRevOverride: "remote-other",
    });
    expect(overridden.skippedNoChange).toBe(false);
    expect(overridden.tabHashes.t1).not.toBe(first.tabHashes.t1);
  });

  it("populates lastSyncedTabHashes when restoring a remote workspace", async () => {
    const engine = new WorkspaceSyncEngine();
    const adapter = new MockCasCloudAdapter();
    const ws = makeWs();
    const uploaded = await engine.uploadWorkspace(adapter, ws);

    const restored = await engine.restoreWorkspace(adapter, uploaded.remotePath);
    expect(restored.status).toBe("restored");
    expect(restored.tabHashes?.t1).toBe(uploaded.tabHashes.t1);
    expect(
      restored.workspace?.syncMetaByProvider?.github?.lastSyncedTabHashes?.t1,
    ).toBe(uploaded.tabHashes.t1);
  });

  it("refuses to upload a locked Encrypted Workspace (never leaks plaintext)", async () => {
    const engine = new WorkspaceSyncEngine();
    const adapter = new MockCasCloudAdapter();
    const { config } = await createVaultKeyConfig("secret-1", {
      iterations: 1000,
    });
    const encryptedWs = makeWs({ vault: config, tabs: [], tabCount: 1 });

    await expect(engine.uploadWorkspace(adapter, encryptedWs)).rejects.toMatchObject({
      code: "VAULT_LOCKED",
    });
    expect(adapter.writeCount).toBe(0);
  });

  it("computes accurate 4-state sync status per provider", () => {
    const engine = new WorkspaceSyncEngine();
    const ws = makeWs({
      localRevision: 5,
      syncMetaByProvider: {
        dropbox: {
          providerId: "dropbox",
          remotePath: "workspaces/ws-alpha.scripta.json",
          baseRemoteRev: "r1",
          lastSyncedAt: 1000,
          lastSyncedRevision: 5,
          status: "synced",
        },
      },
    });

    expect(engine.computeWorkspaceSyncState(ws, "dropbox", false).state).toBe(
      "not-connected",
    );
    expect(
      engine.computeWorkspaceSyncState(ws, "github", true, undefined).state,
    ).toBe("new");
    expect(
      engine.computeWorkspaceSyncState(ws, "dropbox", true, {
        id: "r1",
        rev: "r1",
        name: "ws-alpha.scripta.json",
        path: "workspaces/ws-alpha.scripta.json",
        type: "file",
      }).state,
    ).toBe("synced");
    expect(
      engine.computeWorkspaceSyncState(
        { ...ws, localRevision: 6 },
        "dropbox",
        true,
        {
          id: "r2",
          rev: "r2",
          name: "ws-alpha.scripta.json",
          path: "workspaces/ws-alpha.scripta.json",
          type: "file",
        },
      ).state,
    ).toBe("conflict");
  });
});
