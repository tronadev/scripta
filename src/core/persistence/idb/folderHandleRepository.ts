import type { IFolderHandleRepository } from "../types";
import { getDB, STORES } from "./database";

export const idbFolderHandleRepository: IFolderHandleRepository = {
  async save(workspaceId, handle) {
    try {
      const db = await getDB();
      await db.put(STORES.FOLDER_HANDLES, handle, workspaceId);
    } catch (error) {
      console.warn(
        `Failed to save folder handle for workspace "${workspaceId}"`,
        error,
      );
    }
  },

  async load(workspaceId) {
    try {
      const db = await getDB();
      const handle = await db.get(STORES.FOLDER_HANDLES, workspaceId);
      return handle instanceof FileSystemDirectoryHandle ? handle : null;
    } catch (error) {
      console.warn(
        `Failed to load folder handle for workspace "${workspaceId}"`,
        error,
      );
      return null;
    }
  },

  async delete(workspaceId) {
    try {
      const db = await getDB();
      await db.delete(STORES.FOLDER_HANDLES, workspaceId);
    } catch (error) {
      console.warn(
        `Failed to delete folder handle for workspace "${workspaceId}"`,
        error,
      );
    }
  },
};
