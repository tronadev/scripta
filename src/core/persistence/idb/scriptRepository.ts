import type {
  ScriptFunction,
  ScriptMetadata,
} from "../../../features/scripts/types/script.types";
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

  async saveScript(script: ScriptMetadata) {
    try {
      const db = await getDB();
      await db.put(STORES.SCRIPTS, script);
    } catch (error) {
      console.warn("Failed to save script to IndexedDB", error);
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
};
