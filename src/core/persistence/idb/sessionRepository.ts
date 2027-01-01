import { stripLegacyRawBuffer } from "../../encoding";
import type { ISessionRepository, SessionRecord } from "../types";
import { getDB, STORES } from "./database";

const CURRENT_SESSION_KEY = "current_session";

export const idbSessionRepository: ISessionRepository = {
  async save(tabs, activeTabId, tabGroups) {
    try {
      const cleanTabs = tabs.map((t) => stripLegacyRawBuffer(t));
      const db = await getDB();
      try {
        await db.put(
          STORES.SESSION,
          { tabs: cleanTabs, activeTabId, tabGroups },
          CURRENT_SESSION_KEY,
        );
      } catch {
        const sanitizedTabs = cleanTabs.map((t) => {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { fileHandle, ...rest } = t;
          return rest;
        });
        await db.put(
          STORES.SESSION,
          { tabs: sanitizedTabs, activeTabId, tabGroups },
          CURRENT_SESSION_KEY,
        );
      }
    } catch (error) {
      console.warn("Failed to save tabs session to IndexedDB", error);
    }
  },

  async load(): Promise<SessionRecord | null> {
    try {
      const db = await getDB();
      const data = await db.get(STORES.SESSION, CURRENT_SESSION_KEY);
      if (!data) return null;
      return {
        ...data,
        tabs: Array.isArray(data.tabs)
          ? data.tabs.map((t: SessionRecord["tabs"][number]) =>
              stripLegacyRawBuffer(t),
            )
          : [],
      };
    } catch (error) {
      console.warn("Failed to load tabs session from IndexedDB", error);
      return null;
    }
  },

  async clear(): Promise<void> {
    try {
      const db = await getDB();
      await db.delete(STORES.SESSION, CURRENT_SESSION_KEY);
    } catch (error) {
      console.warn("Failed to clear tabs session from IndexedDB", error);
    }
  },
};
