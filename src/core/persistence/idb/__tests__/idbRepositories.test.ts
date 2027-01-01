import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach, vi } from "vitest";
import type {
  EditorSettings,
  FileTab,
  RecentFileEntry,
} from "../../../types/file.types";
import type { WorkspaceSession } from "../../../types/workspace.types";
import type {
  ScriptFolder,
  UserScript,
} from "../../../../features/scripts/types/script.types";
import {
  DB_NAME,
  DB_VERSION,
  STORES,
  getDB,
  resetDatabaseCacheForTests,
} from "../database";
import { idbSessionRepository } from "../sessionRepository";
import { idbSettingsRepository } from "../settingsRepository";
import { idbWorkspaceRepository } from "../workspaceRepository";
import { idbScriptRepository } from "../scriptRepository";
import { idbRecentFilesRepository } from "../recentFilesRepository";
import { idbCloudAuthRepository } from "../cloudAuthRepository";
import { idbFolderHandleRepository } from "../folderHandleRepository";
import { idbLocalSnapshotRepository } from "../localSnapshotRepository";
import { isDeviceEncryptedRecord } from "../../../utils/cryptoUtils";

function createSampleTab(overrides: Partial<FileTab> = {}): FileTab {
  return {
    id: "tab-1",
    name: "notes.md",
    content: "# Hello",
    savedContent: "# Hello",
    language: "markdown",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
    previewType: "markdown",
    ...overrides,
  };
}

function createSampleWorkspace(
  overrides: Partial<WorkspaceSession> = {},
): WorkspaceSession {
  return {
    id: "ws-1",
    name: "Primary",
    description: "Main workspace",
    createdAt: 1700000000000,
    updatedAt: 1700000001000,
    activeTabId: "tab-1",
    tabs: [createSampleTab()],
    tabGroups: [],
    ...overrides,
  };
}

async function resetIndexedDB(): Promise<void> {
  await resetDatabaseCacheForTests();
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });
}

describe("IndexedDB Repositories (TextEditorDB v7 integration)", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await resetIndexedDB();
  });

  it("initializes TextEditorDB v7 with all 9 object stores", async () => {
    const db = await getDB();
    expect(db.name).toBe(DB_NAME);
    expect(db.version).toBe(DB_VERSION);
    for (const storeName of Object.values(STORES)) {
      expect(db.objectStoreNames.contains(storeName)).toBe(true);
    }
  });

  it("saves and loads session tabs and tabGroups via idbSessionRepository", async () => {
    expect(await idbSessionRepository.load()).toBeNull();

    const tabs = [createSampleTab({ id: "t1" }), createSampleTab({ id: "t2", name: "a.ts" })];
    const groups = [{ id: "g1", name: "Docs", color: "emerald" as const }];

    await idbSessionRepository.save(tabs, "t2", groups);
    const loaded = await idbSessionRepository.load();

    expect(loaded).not.toBeNull();
    expect(loaded?.activeTabId).toBe("t2");
    expect(loaded?.tabs).toHaveLength(2);
    expect(loaded?.tabGroups).toEqual(groups);
  });

  it("strips non-cloneable fileHandle when db.put rejects on first attempt", async () => {
    const fakeHandle = {
      kind: "file",
      name: "secret.txt",
      uncloneable: () => "nope",
    } as unknown as FileSystemFileHandle;

    const tabs = [createSampleTab({ id: "t-handle", fileHandle: fakeHandle })];
    await idbSessionRepository.save(tabs, "t-handle", []);

    const loaded = await idbSessionRepository.load();
    expect(loaded?.tabs).toHaveLength(1);
    expect(loaded?.tabs[0].id).toBe("t-handle");
    expect(loaded?.tabs[0].fileHandle).toBeUndefined();
  });

  it("saves and loads EditorSettings via idbSettingsRepository", async () => {
    expect(await idbSettingsRepository.load()).toBeNull();

    const settings: EditorSettings = {
      theme: "light",
      fontSize: 16,
      tabSize: 4,
      lineWrapping: true,
      minimap: false,
      autoSave: true,
      previewWidthRatio: 0.45,
      tabBarPosition: "left",
      showToolbar: true,
      showStatusBar: false,
      showTabBar: true,
      showLineNumbers: true,
      showWhitespace: false,
    };

    await idbSettingsRepository.save(settings);
    const loaded = await idbSettingsRepository.load();
    expect(loaded).toEqual(settings);
  });

  it("performs CRUD and active ID persistence via idbWorkspaceRepository", async () => {
    expect(await idbWorkspaceRepository.loadAll()).toEqual([]);
    expect(await idbWorkspaceRepository.loadActiveId()).toBeNull();

    const ws1 = createSampleWorkspace({ id: "ws-1", name: "One" });
    const ws2 = createSampleWorkspace({ id: "ws-2", name: "Two" });

    await idbWorkspaceRepository.save(ws1);
    await idbWorkspaceRepository.save(ws2);
    await idbWorkspaceRepository.saveActiveId("ws-2");

    const all = await idbWorkspaceRepository.loadAll();
    expect(all.map((w) => w.id).sort()).toEqual(["ws-1", "ws-2"]);
    expect(await idbWorkspaceRepository.loadActiveId()).toBe("ws-2");

    await idbWorkspaceRepository.delete("ws-1");
    const afterDelete = await idbWorkspaceRepository.loadAll();
    expect(afterDelete.map((w) => w.id)).toEqual(["ws-2"]);
  });

  it("performs CRUD and batch persistence for scripts and folders via idbScriptRepository", async () => {
    const folder: ScriptFolder = {
      id: "fld-1",
      name: "Text Tools",
      order: 0,
      createdAt: 1000,
      updatedAt: 1000,
    };
    const v2Scripts: UserScript[] = [
      {
        schemaVersion: 2,
        id: "sc-v2-1",
        name: "One",
        description: "First",
        folderId: "fld-1",
        order: 1,
        target: "tab",
        inputs: [],
        code: "async function run() {}",
        createdAt: 1000,
        updatedAt: 1000,
      },
      {
        schemaVersion: 2,
        id: "sc-v2-2",
        name: "Two",
        description: "Second",
        folderId: null,
        order: 0,
        target: "selection",
        inputs: [],
        code: "async function run() {}",
        createdAt: 1000,
        updatedAt: 1000,
      },
    ];

    await idbScriptRepository.saveFoldersBatch([folder]);
    await idbScriptRepository.saveScriptsBatch(v2Scripts);

    expect(await idbScriptRepository.loadFolders()).toEqual([folder]);
    const loadedV2 = await idbScriptRepository.loadUserScripts();
    expect(loadedV2).toHaveLength(2);
    expect(loadedV2.map((s) => s.id).sort()).toEqual(["sc-v2-1", "sc-v2-2"]);

    await idbScriptRepository.deleteScript("sc-v2-1");
    await idbScriptRepository.deleteScript("sc-v2-2");
    await idbScriptRepository.deleteFolder("fld-1");
    expect(await idbScriptRepository.loadUserScripts()).toEqual([]);
    expect(await idbScriptRepository.loadFolders()).toEqual([]);
  });

  it("saves, loads, and clears recent files via idbRecentFilesRepository", async () => {
    expect(await idbRecentFilesRepository.load()).toEqual([]);

    const entries = [
      {
        name: "readme.md",
        handle: undefined as unknown as FileSystemFileHandle,
        lastOpenedAt: 1700000000000,
      },
    ] satisfies RecentFileEntry[];

    await idbRecentFilesRepository.save(entries);
    const loaded = await idbRecentFilesRepository.load();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].name).toBe("readme.md");

    await idbRecentFilesRepository.clear();
    expect(await idbRecentFilesRepository.load()).toEqual([]);
  });

  it("encrypts and decrypts cloud auth when Web Crypto is available", async () => {
    if (!window.crypto?.subtle) {
      return;
    }

    const auth = { accessToken: "ghp_secret_123", owner: "me", repo: "notes" };
    await idbCloudAuthRepository.save("github", auth);

    const db = await getDB();
    const raw = await db.get(STORES.CLOUD_AUTH, "github");
    expect(isDeviceEncryptedRecord(raw)).toBe(true);

    const loaded = await idbCloudAuthRepository.load<typeof auth>("github");
    expect(loaded).toEqual(auth);

    await idbCloudAuthRepository.delete("github");
    expect(await idbCloudAuthRepository.load("github")).toBeNull();
  });

  it("falls back cleanly to unencrypted cloud auth when Web Crypto is unavailable", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const originalSubtle = window.crypto.subtle;
    Object.defineProperty(window.crypto, "subtle", {
      value: undefined,
      configurable: true,
    });

    try {
      const auth = { accessToken: "fallback_token" };
      await idbCloudAuthRepository.save("dropbox", auth);

      const db = await getDB();
      const raw = await db.get(STORES.CLOUD_AUTH, "dropbox");
      expect(isDeviceEncryptedRecord(raw)).toBe(false);
      expect(raw).toEqual(auth);

      const loaded = await idbCloudAuthRepository.load<typeof auth>("dropbox");
      expect(loaded).toEqual(auth);
      expect(warnSpy).toHaveBeenCalled();
    } finally {
      Object.defineProperty(window.crypto, "subtle", {
        value: originalSubtle,
        configurable: true,
      });
    }
  });

  it("saves, loads (with instanceof check), and deletes folder handles", async () => {
    const originalDirHandle = globalThis.FileSystemDirectoryHandle;

    class MockDirectoryHandle {
      kind = "directory" as const;
      name: string;
      constructor(name: string) {
        this.name = name;
      }
    }

    // Store a plain serializable object and verify instanceof gate
    Object.defineProperty(globalThis, "FileSystemDirectoryHandle", {
      value: MockDirectoryHandle,
      configurable: true,
    });

    try {
      const plainObj = { kind: "directory", name: "docs" };
      await idbFolderHandleRepository.save(
        "ws-plain",
        plainObj as unknown as FileSystemDirectoryHandle,
      );
      // Plain structured-cloned object is not instanceof MockDirectoryHandle -> returns null
      expect(await idbFolderHandleRepository.load("ws-plain")).toBeNull();

      await idbFolderHandleRepository.delete("ws-plain");
      const db = await getDB();
      expect(await db.get(STORES.FOLDER_HANDLES, "ws-plain")).toBeUndefined();
    } finally {
      Object.defineProperty(globalThis, "FileSystemDirectoryHandle", {
        value: originalDirHandle,
        configurable: true,
      });
    }
  });

  it("saves, lists, prunes (max 5), and deletes local workspace snapshots", async () => {
    const baseWs = createSampleWorkspace({ id: "ws-snap", name: "Snap WS" });
    for (let i = 0; i < 7; i++) {
      await idbLocalSnapshotRepository.saveSnapshot(
        "ws-snap",
        "pre-restore",
        { ...baseWs, updatedAt: 1000 + i },
        5,
      );
      await new Promise((r) => setTimeout(r, 2));
    }

    const list = await idbLocalSnapshotRepository.listSnapshots("ws-snap");
    expect(list).toHaveLength(5);
    expect(list[0].createdAt).toBeGreaterThanOrEqual(list[4].createdAt);

    await idbLocalSnapshotRepository.deleteSnapshot(list[0].id);
    expect(await idbLocalSnapshotRepository.listSnapshots("ws-snap")).toHaveLength(4);

    await idbLocalSnapshotRepository.deleteByWorkspace("ws-snap");
    expect(await idbLocalSnapshotRepository.listSnapshots("ws-snap")).toEqual([]);
  });
});
