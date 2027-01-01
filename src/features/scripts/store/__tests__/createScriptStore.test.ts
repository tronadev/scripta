import { describe, it, expect, vi } from "vitest";
import { createScriptStore } from "../createScriptStore";
import type { IScriptRepository } from "../../../../core/persistence/types";
import type {
  ScriptFolder,
  UserScript,
} from "../../types/script.types";
import type {
  LegacyScriptFunction,
  LegacyScriptMetadata,
} from "../../types/legacy.types";

function createMockRepository(seed?: {
  scripts?: Array<UserScript | LegacyScriptMetadata>;
  folders?: ScriptFolder[];
  legacyFunctions?: LegacyScriptFunction[];
}) {
  const scripts = new Map<string, UserScript | LegacyScriptMetadata>(
    (seed?.scripts ?? []).map((s) => [s.id, s]),
  );
  const folders = new Map<string, ScriptFolder>(
    (seed?.folders ?? []).map((f) => [f.id, f]),
  );
  const legacyFunctions = seed?.legacyFunctions ?? [];

  const repo: IScriptRepository = {
    loadLegacyFunctions: vi.fn(async () => legacyFunctions),
    loadUserScripts: vi.fn(async () => Array.from(scripts.values())),
    saveScript: vi.fn(async (s) => {
      scripts.set(s.id, s);
    }),
    saveScriptsBatch: vi.fn(async (batch) => {
      for (const s of batch) scripts.set(s.id, s);
    }),
    deleteScript: vi.fn(async (id) => {
      scripts.delete(id);
    }),
    loadFolders: vi.fn(async () => Array.from(folders.values())),
    saveFolder: vi.fn(async (f) => {
      folders.set(f.id, f);
    }),
    saveFoldersBatch: vi.fn(async (batch) => {
      for (const f of batch) folders.set(f.id, f);
    }),
    deleteFolder: vi.fn(async (id) => {
      folders.delete(id);
    }),
  };

  return { repo, scripts, folders };
}

describe("createScriptStore (v2)", () => {
  it("seeds a v2 demo script when repository is empty", async () => {
    const { repo, scripts } = createMockRepository();
    const store = createScriptStore(repo);

    await store.getState().init();

    expect(store.getState().isLoaded).toBe(true);
    expect(store.getState().scripts).toHaveLength(1);
    expect(store.getState().scripts[0].schemaVersion).toBe(2);
    expect(scripts.size).toBe(1);
  });

  it("migrates legacy scripts and folders atomically on init", async () => {
    const legacy: LegacyScriptMetadata = {
      id: "old-1",
      name: "Legacy Tool",
      description: "Old desc",
      group: "Utils",
      inputs: [],
      code: "async function run() {}",
      createdAt: 10,
      updatedAt: 10,
    };
    const { repo } = createMockRepository({ scripts: [legacy] });
    const store = createScriptStore(repo);

    await store.getState().init();

    expect(repo.saveFoldersBatch).toHaveBeenCalledTimes(1);
    expect(repo.saveScriptsBatch).toHaveBeenCalledTimes(1);
    expect(store.getState().folders).toHaveLength(1);
    expect(store.getState().scripts[0].schemaVersion).toBe(2);
    expect(store.getState().scripts[0].folderId).toBe(
      store.getState().folders[0].id,
    );
  });

  it("persists script order, pin, duplicate, and folder ungroup/delete", async () => {
    const { repo } = createMockRepository();
    const store = createScriptStore(repo);
    await store.getState().init();

    const folder = await store.getState().createFolder("My Folder");
    const first = store.getState().scripts[0];
    const second = await store.getState().saveScript({
      name: "Second Script",
      description: "Desc",
      folderId: folder.id,
      target: "selection",
      inputs: [],
      code: "async function run() {}",
    });

    // Reorder persists via batch save and survives fresh store hydration
    await store.getState().reorderScripts([second.id, first.id]);
    expect(store.getState().scripts.map((s) => s.id)).toEqual([
      second.id,
      first.id,
    ]);
    expect(store.getState().scripts[0].order).toBe(0);
    expect(store.getState().scripts[1].order).toBe(1);

    const rehydrated = createScriptStore(repo);
    await rehydrated.getState().init();
    expect(rehydrated.getState().scripts.map((s) => s.id)).toEqual([
      second.id,
      first.id,
    ]);

    // Pin & duplicate
    await store.getState().togglePinScript(second.id);
    expect(store.getState().scripts[0].pinned).toBe(true);

    const dup = await store.getState().duplicateScript(second.id);
    expect(dup?.name).toBe("Second Script (Copy)");
    expect(dup?.pinned).toBe(false);

    // Ungroup folder keeps scripts
    await store.getState().deleteFolder(folder.id, "ungroup");
    expect(store.getState().folders).toHaveLength(0);
    expect(
      store.getState().scripts.find((s) => s.id === second.id)?.folderId,
    ).toBeNull();
  });

  it("interleaves folders and standalone scripts via reorderTopLevel", async () => {
    const { repo } = createMockRepository();
    const store = createScriptStore(repo);
    await store.getState().init();

    const f1 = await store.getState().createFolder("Alpha");
    const f2 = await store.getState().createFolder("Beta");
    const standalone = store.getState().scripts[0];

    await store.getState().reorderTopLevel([
      { kind: "folder", id: f2.id },
      { kind: "script", id: standalone.id },
      { kind: "folder", id: f1.id },
    ]);

    expect(store.getState().folders.find((f) => f.id === f2.id)?.order).toBe(0);
    expect(
      store.getState().scripts.find((s) => s.id === standalone.id)?.order,
    ).toBe(1);
    expect(store.getState().folders.find((f) => f.id === f1.id)?.order).toBe(2);
  });

  it("exports and imports v2 bundles with conflict strategy", async () => {
    const { repo } = createMockRepository();
    const store = createScriptStore(repo);
    await store.getState().init();

    const json = store.getState().exportBundle();
    const result = await store.getState().importBundle(json, "duplicate");
    expect(result.importedCount).toBe(1);
    expect(result.isLegacy).toBe(false);
    expect(store.getState().scripts).toHaveLength(2);

    const skipResult = await store.getState().importBundle(json, "skip");
    expect(skipResult.importedCount).toBe(0);
    expect(skipResult.skippedCount).toBe(1);
  });
});
