import type {
  ScriptFolder,
  ScriptFunction,
  ScriptMetadata,
  UserScript,
} from "../../../features/scripts/types/script.types";
import type { LegacyScriptFunction } from "../../../features/scripts/types/legacy.types";
import type { IScriptRepository } from "../types";
import { getDB, STORES } from "./database";

export const idbScriptRepository: IScriptRepository = {
  async loadFunctions(): Promise<ScriptFunction[]> {
    try {
      const db = await getDB();
      return await db.getAll(STORES.SCRIPT_FUNCTIONS);
    } catch (error) {
      console.warn("Failed to load script functions from IndexedDB", error);
      return [];
    }
  },

  async loadLegacyFunctions(): Promise<LegacyScriptFunction[]> {
    try {
      const db = await getDB();
      return await db.getAll(STORES.SCRIPT_FUNCTIONS);
    } catch (error) {
      console.warn(
        "Failed to load legacy script functions from IndexedDB",
        error,
      );
      return [];
    }
  },

  async saveFunction(fn: ScriptFunction) {
    try {
      const db = await getDB();
      await db.put(STORES.SCRIPT_FUNCTIONS, fn);
    } catch (error) {
      console.warn("Failed to save script function to IndexedDB", error);
    }
  },

  async deleteFunction(id: string) {
    try {
      const db = await getDB();
      await db.delete(STORES.SCRIPT_FUNCTIONS, id);
    } catch (error) {
      console.warn("Failed to delete script function from IndexedDB", error);
    }
  },

  async loadScripts(): Promise<ScriptMetadata[]> {
    try {
      const db = await getDB();
      return await db.getAll(STORES.SCRIPTS);
    } catch (error) {
      console.warn("Failed to load scripts from IndexedDB", error);
      return [];
    }
  },

  async loadUserScripts(): Promise<(UserScript | ScriptMetadata)[]> {
    try {
      const db = await getDB();
      return await db.getAll(STORES.SCRIPTS);
    } catch (error) {
      console.warn("Failed to load user scripts from IndexedDB", error);
      return [];
    }
  },

  async saveScript(script: ScriptMetadata | UserScript) {
    try {
      const db = await getDB();
      await db.put(STORES.SCRIPTS, script);
    } catch (error) {
      console.warn("Failed to save script to IndexedDB", error);
    }
  },

  async saveScriptsBatch(scripts: UserScript[]) {
    if (scripts.length === 0) return;
    try {
      const db = await getDB();
      const tx = db.transaction(STORES.SCRIPTS, "readwrite");
      await Promise.all([
        ...scripts.map((script) => tx.store.put(script)),
        tx.done,
      ]);
    } catch (error) {
      console.warn("Failed to batch save scripts to IndexedDB", error);
    }
  },

  async deleteScript(id: string) {
    try {
      const db = await getDB();
      await db.delete(STORES.SCRIPTS, id);
    } catch (error) {
      console.warn("Failed to delete script from IndexedDB", error);
    }
  },

  async loadFolders(): Promise<ScriptFolder[]> {
    try {
      const db = await getDB();
      return await db.getAll(STORES.SCRIPT_FOLDERS);
    } catch (error) {
      console.warn("Failed to load script folders from IndexedDB", error);
      return [];
    }
  },

  async saveFolder(folder: ScriptFolder) {
    try {
      const db = await getDB();
      await db.put(STORES.SCRIPT_FOLDERS, folder);
    } catch (error) {
      console.warn("Failed to save script folder to IndexedDB", error);
    }
  },

  async saveFoldersBatch(folders: ScriptFolder[]) {
    if (folders.length === 0) return;
    try {
      const db = await getDB();
      const tx = db.transaction(STORES.SCRIPT_FOLDERS, "readwrite");
      await Promise.all([
        ...folders.map((folder) => tx.store.put(folder)),
        tx.done,
      ]);
    } catch (error) {
      console.warn("Failed to batch save script folders to IndexedDB", error);
    }
  },

  async deleteFolder(id: string) {
    try {
      const db = await getDB();
      await db.delete(STORES.SCRIPT_FOLDERS, id);
    } catch (error) {
      console.warn("Failed to delete script folder from IndexedDB", error);
    }
  },
};
