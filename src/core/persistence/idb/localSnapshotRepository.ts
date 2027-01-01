import type { WorkspaceSession } from "../../types/workspace.types";
import type {
  ILocalSnapshotRepository,
  LocalSnapshotReason,
  LocalWorkspaceSnapshot,
} from "../types";
import { getDB, STORES } from "./database";
import { generateUUID } from "../../utils/uuid";

const DEFAULT_MAX_SNAPSHOTS = 5;

function sanitizeWorkspaceForSnapshot(ws: WorkspaceSession): WorkspaceSession {
  const sanitizedTabs = ws.tabs.map((tab) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { fileHandle, ...rest } = tab;
    return rest;
  });
  return {
    ...ws,
    tabs: sanitizedTabs,
  };
}

export const idbLocalSnapshotRepository: ILocalSnapshotRepository = {
  async saveSnapshot(
    workspaceId: string,
    reason: LocalSnapshotReason,
    workspace: WorkspaceSession,
    maxPerWorkspace: number = DEFAULT_MAX_SNAPSHOTS,
  ): Promise<LocalWorkspaceSnapshot> {
    const sanitized = sanitizeWorkspaceForSnapshot(workspace);
    const record: LocalWorkspaceSnapshot = {
      id: generateUUID(),
      workspaceId,
      workspaceName: workspace.name,
      reason,
      createdAt: Date.now(),
      tabCount: workspace.vault
        ? (workspace.tabCount ?? workspace.tabs.length)
        : workspace.tabs.length,
      isEncrypted: Boolean(workspace.vault),
      snapshot: sanitized,
    };

    try {
      const db = await getDB();
      await db.put(STORES.LOCAL_SNAPSHOTS, record);

      // Prune oldest snapshots beyond maxPerWorkspace
      const existing = await this.listSnapshots(workspaceId);
      if (existing.length > maxPerWorkspace) {
        const toDelete = existing.slice(maxPerWorkspace);
        const tx = db.transaction(STORES.LOCAL_SNAPSHOTS, "readwrite");
        for (const item of toDelete) {
          await tx.store.delete(item.id);
        }
        await tx.done;
      }
    } catch (error) {
      console.warn("Failed to save local workspace snapshot", error);
    }

    return record;
  },

  async listSnapshots(workspaceId: string): Promise<LocalWorkspaceSnapshot[]> {
    try {
      const db = await getDB();
      const index = db
        .transaction(STORES.LOCAL_SNAPSHOTS)
        .store.index("byWorkspaceId");
      const items = (await index.getAll(
        workspaceId,
      )) as LocalWorkspaceSnapshot[];
      return items.sort((a, b) => b.createdAt - a.createdAt);
    } catch (error) {
      console.warn("Failed to list local workspace snapshots", error);
      return [];
    }
  },

  async deleteSnapshot(id: string): Promise<void> {
    try {
      const db = await getDB();
      await db.delete(STORES.LOCAL_SNAPSHOTS, id);
    } catch (error) {
      console.warn("Failed to delete local workspace snapshot", error);
    }
  },

  async deleteByWorkspace(workspaceId: string): Promise<void> {
    try {
      const items = await this.listSnapshots(workspaceId);
      if (items.length === 0) return;
      const db = await getDB();
      const tx = db.transaction(STORES.LOCAL_SNAPSHOTS, "readwrite");
      for (const item of items) {
        await tx.store.delete(item.id);
      }
      await tx.done;
    } catch (error) {
      console.warn("Failed to clear workspace snapshots", error);
    }
  },
};
