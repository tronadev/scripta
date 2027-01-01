import type { EditorSettings } from "../../types/file.types";
import type { ISettingsRepository } from "../types";
import { getDB, STORES } from "./database";

const APP_SETTINGS_KEY = "app-settings";

export const idbSettingsRepository: ISettingsRepository = {
  async save(settings: EditorSettings) {
    try {
      const db = await getDB();
      await db.put(STORES.SETTINGS, settings, APP_SETTINGS_KEY);
    } catch (error) {
      console.warn("Failed to save settings to IndexedDB", error);
    }
  },

  async load(): Promise<EditorSettings | null> {
    try {
      const db = await getDB();
      const data = await db.get(STORES.SETTINGS, APP_SETTINGS_KEY);
      return data || null;
    } catch (error) {
      console.warn("Failed to load settings from IndexedDB", error);
      return null;
    }
  },
};
