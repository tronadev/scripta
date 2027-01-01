import type { RecentFileEntry } from "../../types/file.types";
import type { IRecentFilesRepository } from "../types";
import { getDB, STORES } from "./database";

const RECENT_LIST_KEY = "recent_list";

export const idbRecentFilesRepository: IRecentFilesRepository = {
  async load(): Promise<RecentFileEntry[]> {
    try {
      const db = await getDB();
      const records = await db.get(STORES.RECENT_FILES, RECENT_LIST_KEY);
      return Array.isArray(records) ? records : [];
    } catch (error) {
      console.warn("Failed to load recent files from IndexedDB", error);
      return [];
    }
  },

  async save(entries: RecentFileEntry[]) {
    try {
      const db = await getDB();
      await db.put(STORES.RECENT_FILES, entries, RECENT_LIST_KEY);
    } catch (error) {
      console.warn("Failed to save recent files to IndexedDB", error);
    }
  },

  async clear() {
    try {
      const db = await getDB();
      await db.delete(STORES.RECENT_FILES, RECENT_LIST_KEY);
    } catch (error) {
      console.warn("Failed to clear recent files from IndexedDB", error);
    }
  },
};
