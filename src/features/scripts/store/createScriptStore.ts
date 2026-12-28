import { create } from "zustand";
import type { IScriptRepository } from "../../../core/persistence/types";
import type {
  ScriptFolder,
  ScriptPermissions,
  ScriptSampleTest,
  UserScript,
} from "../types/script.types";
import { migrateLegacyScriptsToV2 } from "../services/scriptMigration";
import {
  applyImportStrategy,
  parseImportBundle,
  serializeExportBundle,
  type ImportConflictStrategy,
} from "../services/scriptSchema";

export interface ScriptInputDraft {
  id?: string;
  name: string;
  description: string;
  folderId: string | null;
  target: UserScript["target"];
  permissions?: ScriptPermissions;
  inputs: UserScript["inputs"];
  code: string;
  sampleInput?: string;
  sampleTest?: ScriptSampleTest;
  author?: string;
  version?: string;
  pinned?: boolean;
}

export interface ScriptStoreV2State {
  scripts: UserScript[];
  folders: ScriptFolder[];
  isLoaded: boolean;
  collapsedFolderIds: Record<string, boolean>;

  init: () => Promise<void>;
  toggleFolderCollapse: (folderId: string) => void;

  // Script CRUD
  saveScript: (draft: ScriptInputDraft) => Promise<UserScript>;
  deleteScript: (id: string) => Promise<boolean>;
  duplicateScript: (id: string) => Promise<UserScript | null>;
  togglePinScript: (id: string) => Promise<void>;
  moveScriptToFolder: (id: string, folderId: string | null) => Promise<void>;
  reorderScripts: (
    orderedIds: string[],
    targetFolderUpdates?: Record<string, string | null>,
  ) => Promise<void>;

  // Folder CRUD
  createFolder: (name: string) => Promise<ScriptFolder>;
  renameFolder: (folderId: string, newName: string) => Promise<void>;
  deleteFolder: (
    folderId: string,
    mode: "ungroup" | "delete-scripts",
  ) => Promise<void>;
  reorderTopLevel: (
    entries: Array<{ kind: "folder" | "script"; id: string }>,
  ) => Promise<void>;

  // Templates
  addTemplates: (
    templates: UserScript[],
    folderId: string | null | "keep-template-group",
    templateFolderNames?: Record<string, string>,
  ) => Promise<number>;

  // Import / Export
  exportBundle: (scriptIds?: string[]) => string;
  importBundle: (
    jsonStr: string,
    conflictStrategy?: ImportConflictStrategy,
  ) => Promise<{
    importedCount: number;
    skippedCount: number;
    replacedCount: number;
    createdFolders: number;
    isLegacy: boolean;
    networkScripts: UserScript[];
  }>;
}

const DEFAULT_DEMO_SCRIPT_CODE = `async function run(inputs, context) {
  context.log("Running Text Formatter...");
  const sourceTab = inputs.sourceTab
    ? context.getTab(inputs.sourceTab)
    : context.currentTab;

  const text = context.target === "selection" && context.selectedText
    ? context.selectedText
    : sourceTab?.content ?? "";

  if (!text) {
    throw new Error("No text available to format.");
  }

  let output = context.utils.trimLines(text);
  output = context.utils.sortLines(
    output,
    inputs.sortOrder === "Descending",
    true,
  );
  if (inputs.capitalize) {
    output = context.utils.capitalize(output);
  }

  context.log("Formatted", output.length, "characters.");
  context.createTab((sourceTab?.name || "Output") + " (Formatted)", output);
}`;

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function createDemoScript(now: number): UserScript {
  return {
    schemaVersion: 2,
    id: "script_sample_formatter",
    name: "Text Formatter Demo",
    description:
      "Trims, sorts, and optionally capitalizes lines using context.utils.",
    folderId: null,
    order: 0,
    target: "tab",
    permissions: { network: false },
    author: "Scripta",
    version: "2.0.0",
    pinned: false,
    inputs: [
      {
        name: "sourceTab",
        label: "Source Tab",
        type: "tab",
        required: true,
        description: "Tab whose content will be formatted",
      },
      {
        name: "sortOrder",
        label: "Sort Direction",
        type: "dropdown",
        options: ["Ascending", "Descending"],
        defaultValue: "Ascending",
      },
      {
        name: "capitalize",
        label: "Capitalize Words",
        type: "boolean",
        defaultValue: false,
      },
    ],
    code: DEFAULT_DEMO_SCRIPT_CODE,
    createdAt: now,
    updatedAt: now,
  };
}

function sortByOrder<T extends { order: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.order - b.order);
}

/**
 * Dependency-injected Zustand store factory for Scripta User Scripts v2.
 */
export function createScriptStore(repository: IScriptRepository) {
  return create<ScriptStoreV2State>((set, get) => ({
    scripts: [],
    folders: [],
    isLoaded: false,
    collapsedFolderIds: {},

    toggleFolderCollapse: (folderId) => {
      set((state) => ({
        collapsedFolderIds: {
          ...state.collapsedFolderIds,
          [folderId]: !state.collapsedFolderIds[folderId],
        },
      }));
    },

    init: async () => {
      if (get().isLoaded) return;

      try {
        const [rawScripts, existingFolders, legacyFunctions] =
          await Promise.all([
            repository.loadUserScripts(),
            repository.loadFolders(),
            repository.loadLegacyFunctions(),
          ]);

        if (rawScripts.length === 0 && existingFolders.length === 0) {
          const demo = createDemoScript(Date.now());
          await repository.saveScript(demo);
          set({ scripts: [demo], folders: [], isLoaded: true });
          return;
        }

        const migrated = migrateLegacyScriptsToV2(
          rawScripts,
          legacyFunctions,
          existingFolders,
        );

        if (migrated.didMigrate) {
          if (migrated.folders.length > 0) {
            await repository.saveFoldersBatch(migrated.folders);
          }
          await repository.saveScriptsBatch(migrated.scripts);
        }

        set({
          scripts: sortByOrder(migrated.scripts),
          folders: sortByOrder(migrated.folders),
          isLoaded: true,
        });
      } catch (error) {
        console.error("Failed to initialize ScriptStore v2:", error);
        set({ scripts: [], folders: [], isLoaded: true });
      }
    },

    saveScript: async (draft) => {
      const now = Date.now();
      const state = get();
      const existing = draft.id
        ? state.scripts.find((s) => s.id === draft.id)
        : undefined;

      const nextOrder = existing
        ? existing.order
        : state.scripts.reduce((max, s) => Math.max(max, s.order), -1) + 1;

      const scriptToSave: UserScript = {
        schemaVersion: 2,
        id: existing ? existing.id : draft.id || generateId("script"),
        name: draft.name.trim(),
        description: draft.description.trim(),
        folderId: draft.folderId ?? null,
        order: nextOrder,
        target: draft.target,
        permissions: { network: Boolean(draft.permissions?.network) },
        inputs: draft.inputs,
        code: draft.code,
        ...(draft.sampleInput !== undefined && draft.sampleInput.trim() !== ""
          ? { sampleInput: draft.sampleInput }
          : {}),
        ...(draft.sampleTest ? { sampleTest: draft.sampleTest } : {}),
        ...(draft.author?.trim() ? { author: draft.author.trim() } : {}),
        ...(draft.version?.trim() ? { version: draft.version.trim() } : {}),
        pinned: Boolean(draft.pinned ?? existing?.pinned ?? false),
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };

      await repository.saveScript(scriptToSave);

      set((prev) => {
        const idx = prev.scripts.findIndex((s) => s.id === scriptToSave.id);
        const next =
          idx >= 0
            ? prev.scripts.map((s, i) => (i === idx ? scriptToSave : s))
            : [...prev.scripts, scriptToSave];
        return { scripts: sortByOrder(next) };
      });

      return scriptToSave;
    },

    deleteScript: async (id) => {
      await repository.deleteScript(id);
      set((state) => ({
        scripts: state.scripts.filter((s) => s.id !== id),
      }));
      return true;
    },

    duplicateScript: async (id) => {
      const original = get().scripts.find((s) => s.id === id);
      if (!original) return null;

      return await get().saveScript({
        name: `${original.name} (Copy)`,
        description: original.description,
        folderId: original.folderId,
        target: original.target,
        permissions: original.permissions,
        inputs: original.inputs,
        code: original.code,
        sampleInput: original.sampleInput,
        sampleTest: original.sampleTest,
        author: original.author,
        version: original.version,
        pinned: false,
      });
    },

    togglePinScript: async (id) => {
      const existing = get().scripts.find((s) => s.id === id);
      if (!existing) return;

      const updated: UserScript = {
        ...existing,
        pinned: !existing.pinned,
        updatedAt: Date.now(),
      };
      await repository.saveScript(updated);
      set((state) => ({
        scripts: state.scripts.map((s) => (s.id === id ? updated : s)),
      }));
    },

    moveScriptToFolder: async (id, folderId) => {
      const existing = get().scripts.find((s) => s.id === id);
      if (!existing || existing.folderId === folderId) return;

      const updated: UserScript = {
        ...existing,
        folderId,
        updatedAt: Date.now(),
      };
      await repository.saveScript(updated);
      set((state) => ({
        scripts: state.scripts.map((s) => (s.id === id ? updated : s)),
      }));
    },

    reorderScripts: async (orderedIds, targetFolderUpdates) => {
      const current = get().scripts;
      const byId = new Map(current.map((s) => [s.id, s]));
      const now = Date.now();
      const updated: UserScript[] = [];

      let orderIndex = 0;
      for (const id of orderedIds) {
        const script = byId.get(id);
        if (!script) continue;
        byId.delete(id);
        const nextFolderId =
          targetFolderUpdates && id in targetFolderUpdates
            ? targetFolderUpdates[id]
            : script.folderId;
        updated.push({
          ...script,
          order: orderIndex++,
          folderId: nextFolderId,
          updatedAt:
            script.order !== orderIndex - 1 || script.folderId !== nextFolderId
              ? now
              : script.updatedAt,
        });
      }

      // Preserve any scripts not included in orderedIds at the end
      for (const remaining of sortByOrder(Array.from(byId.values()))) {
        updated.push({ ...remaining, order: orderIndex++ });
      }

      set({ scripts: updated });
      await repository.saveScriptsBatch(updated);
    },

    createFolder: async (name) => {
      const trimmed = name.trim();
      const now = Date.now();
      const existing = get().folders;
      const nextOrder = existing.reduce((max, f) => Math.max(max, f.order), -1) + 1;

      const folder: ScriptFolder = {
        id: generateId("folder"),
        name: trimmed,
        order: nextOrder,
        createdAt: now,
        updatedAt: now,
      };
      await repository.saveFolder(folder);
      set((state) => ({
        folders: sortByOrder([...state.folders, folder]),
      }));
      return folder;
    },

    renameFolder: async (folderId, newName) => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      const existing = get().folders.find((f) => f.id === folderId);
      if (!existing || existing.name === trimmed) return;

      const updated: ScriptFolder = {
        ...existing,
        name: trimmed,
        updatedAt: Date.now(),
      };
      await repository.saveFolder(updated);
      set((state) => ({
        folders: state.folders.map((f) => (f.id === folderId ? updated : f)),
      }));
    },

    deleteFolder: async (folderId, mode) => {
      if (mode === "delete-scripts") {
        const inside = get().scripts.filter((s) => s.folderId === folderId);
        await Promise.all(inside.map((s) => repository.deleteScript(s.id)));
        await repository.deleteFolder(folderId);

        set((state) => {
          const nextCollapsed = { ...state.collapsedFolderIds };
          delete nextCollapsed[folderId];
          return {
            scripts: state.scripts.filter((s) => s.folderId !== folderId),
            folders: state.folders.filter((f) => f.id !== folderId),
            collapsedFolderIds: nextCollapsed,
          };
        });
        return;
      }

      const now = Date.now();
      const movedScripts = get()
        .scripts.filter((s) => s.folderId === folderId)
        .map((s) => ({ ...s, folderId: null, updatedAt: now }));

      await repository.saveScriptsBatch(movedScripts);
      await repository.deleteFolder(folderId);

        set((state) => {
        const movedIds = new Set(movedScripts.map((s) => s.id));
        const nextCollapsed = { ...state.collapsedFolderIds };
        delete nextCollapsed[folderId];
        return {
          scripts: state.scripts.map((s) =>
            movedIds.has(s.id) ? { ...s, folderId: null, updatedAt: now } : s,
          ),
          folders: state.folders.filter((f) => f.id !== folderId),
          collapsedFolderIds: nextCollapsed,
        };
      });
    },

    reorderTopLevel: async (entries) => {
      const state = get();
      const folderMap = new Map(state.folders.map((f) => [f.id, f]));
      const scriptMap = new Map(state.scripts.map((s) => [s.id, s]));
      const now = Date.now();

      const updatedFolders: ScriptFolder[] = [];
      const updatedUngrouped: UserScript[] = [];

      entries.forEach((entry, idx) => {
        if (entry.kind === "folder") {
          const f = folderMap.get(entry.id);
          if (f) {
            folderMap.delete(entry.id);
            updatedFolders.push({ ...f, order: idx, updatedAt: now });
          }
        } else {
          const s = scriptMap.get(entry.id);
          if (s) {
            scriptMap.delete(entry.id);
            updatedUngrouped.push({
              ...s,
              folderId: null,
              order: idx,
              updatedAt: now,
            });
          }
        }
      });

      // Keep any remaining folders / scripts untouched at the end
      let nextOrder = entries.length;
      for (const f of sortByOrder(Array.from(folderMap.values()))) {
        updatedFolders.push({ ...f, order: nextOrder++ });
      }
      const remainingScripts = Array.from(scriptMap.values());
      const nextScripts = sortByOrder([
        ...updatedUngrouped,
        ...remainingScripts,
      ]);

      set({
        folders: sortByOrder(updatedFolders),
        scripts: nextScripts,
      });

      if (updatedFolders.length > 0) {
        await repository.saveFoldersBatch(updatedFolders);
      }
      if (updatedUngrouped.length > 0) {
        await repository.saveScriptsBatch(updatedUngrouped);
      }
    },

    addTemplates: async (templates, folderTarget, templateFolderNames) => {
      if (templates.length === 0) return 0;
      const now = Date.now();
      const existingFolders = [...get().folders];
      const folderByName = new Map(
        existingFolders.map((f) => [f.name.trim().toLowerCase(), f]),
      );
      const newFolders: ScriptFolder[] = [];
      let nextFolderOrder =
        existingFolders.reduce((max, f) => Math.max(max, f.order), -1) + 1;

      const ensureFolderByName = (name: string): string => {
        const trimmed = name.trim();
        const key = trimmed.toLowerCase();
        const existing = folderByName.get(key);
        if (existing) return existing.id;
        const created: ScriptFolder = {
          id: generateId("folder"),
          name: trimmed,
          order: nextFolderOrder++,
          createdAt: now,
          updatedAt: now,
        };
        folderByName.set(key, created);
        newFolders.push(created);
        return created.id;
      };

      let nextScriptOrder =
        get().scripts.reduce((max, s) => Math.max(max, s.order), -1) + 1;

      const scriptsToAdd: UserScript[] = templates.map((tpl) => {
        let resolvedFolderId: string | null = null;
        if (folderTarget === "keep-template-group") {
          const tplFolderName = templateFolderNames?.[tpl.id];
          if (tplFolderName?.trim()) {
            resolvedFolderId = ensureFolderByName(tplFolderName);
          }
        } else {
          resolvedFolderId = folderTarget;
        }

        return {
          ...tpl,
          schemaVersion: 2,
          id: generateId("script"),
          folderId: resolvedFolderId,
          order: nextScriptOrder++,
          pinned: false,
          createdAt: now,
          updatedAt: now,
        };
      });

      if (newFolders.length > 0) {
        await repository.saveFoldersBatch(newFolders);
      }
      await repository.saveScriptsBatch(scriptsToAdd);

      set((state) => ({
        folders: sortByOrder([...state.folders, ...newFolders]),
        scripts: sortByOrder([...state.scripts, ...scriptsToAdd]),
      }));

      return scriptsToAdd.length;
    },

    exportBundle: (scriptIds) => {
      const state = get();
      const targetScripts = scriptIds
        ? state.scripts.filter((s) => scriptIds.includes(s.id))
        : state.scripts;
      return serializeExportBundle(targetScripts, state.folders);
    },

    importBundle: async (jsonStr, conflictStrategy = "duplicate") => {
      const legacyFunctions = await repository.loadLegacyFunctions();
      const parsed = parseImportBundle(jsonStr, legacyFunctions);

      const state = get();
      const folderIdMap = new Map<string, string>();
      const existingFolderByName = new Map(
        state.folders.map((f) => [f.name.trim().toLowerCase(), f]),
      );
      const foldersToSave: ScriptFolder[] = [];
      let nextFolderOrder =
        state.folders.reduce((max, f) => Math.max(max, f.order), -1) + 1;

      for (const incomingFolder of parsed.folders) {
        const key = incomingFolder.name.trim().toLowerCase();
        const match = existingFolderByName.get(key);
        if (match) {
          folderIdMap.set(incomingFolder.id, match.id);
        } else {
          const newFolder: ScriptFolder = {
            ...incomingFolder,
            id: state.folders.some((f) => f.id === incomingFolder.id)
              ? generateId("folder")
              : incomingFolder.id,
            order: nextFolderOrder++,
          };
          folderIdMap.set(incomingFolder.id, newFolder.id);
          existingFolderByName.set(key, newFolder);
          foldersToSave.push(newFolder);
        }
      }

      const remappedIncomingScripts: UserScript[] = parsed.scripts.map((s) => ({
        ...s,
        folderId: s.folderId ? folderIdMap.get(s.folderId) ?? null : null,
      }));

      const { toSave, skippedCount, replacedCount } = applyImportStrategy(
        remappedIncomingScripts,
        state.scripts,
        conflictStrategy,
        () => generateId("script"),
      );

      if (foldersToSave.length > 0) {
        await repository.saveFoldersBatch(foldersToSave);
      }
      if (toSave.length > 0) {
        await repository.saveScriptsBatch(toSave);
      }

      set((prev) => {
        const scriptMap = new Map(prev.scripts.map((s) => [s.id, s]));
        for (const s of toSave) {
          scriptMap.set(s.id, s);
        }
        return {
          folders: sortByOrder([...prev.folders, ...foldersToSave]),
          scripts: sortByOrder(Array.from(scriptMap.values())),
        };
      });

      return {
        importedCount: toSave.length,
        skippedCount,
        replacedCount,
        createdFolders: foldersToSave.length,
        isLegacy: parsed.isLegacy,
        networkScripts: parsed.networkScripts,
      };
    },
  }));
}
