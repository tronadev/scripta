import { stripLegacyRawBuffer } from "../../encoding";
import type { WorkspaceSession } from "../../types/workspace.types";
import type { IWorkspaceRepository } from "../types";
import { getDB, STORES } from "./database";

const ACTIVE_WORKSPACE_KEY = "active-workspace-id";

function sanitizeWorkspace(ws: WorkspaceSession): WorkspaceSession {
  if (!Array.isArray(ws.tabs)) return ws;
  return {
    ...ws,
    tabs: ws.tabs.map((t) => stripLegacyRawBuffer(t)),
  };
}

export const idbWorkspaceRepository: IWorkspaceRepository = {
  async loadAll(): Promise<WorkspaceSession[]> {
    try {
      const db = await getDB();
      const list = (await db.getAll(STORES.WORKSPACES)) as WorkspaceSession[];
      return list.map(sanitizeWorkspace);
    } catch (error) {
      console.warn("Failed to load workspaces from IndexedDB", error);
      return [];
    }
  },

  async save(ws: WorkspaceSession) {
    try {
      const db = await getDB();
      await db.put(STORES.WORKSPACES, sanitizeWorkspace(ws));
    } catch (error) {
      console.warn("Failed to save workspace to IndexedDB", error);
    }
  },

  async delete(id: string) {
    try {
      const db = await getDB();
      await db.delete(STORES.WORKSPACES, id);
    } catch (error) {
      console.warn("Failed to delete workspace from IndexedDB", error);
    }
  },

  async saveActiveId(id: string) {
    try {
      const db = await getDB();
      await db.put(STORES.SETTINGS, id, ACTIVE_WORKSPACE_KEY);
    } catch (error) {
      console.warn("Failed to save active workspace id to IndexedDB", error);
    }
  },

  async loadActiveId(): Promise<string | null> {
    try {
      const db = await getDB();
      return (await db.get(STORES.SETTINGS, ACTIVE_WORKSPACE_KEY)) || null;
    } catch (error) {
      console.warn("Failed to load active workspace id from IndexedDB", error);
      return null;
    }
  },
};
