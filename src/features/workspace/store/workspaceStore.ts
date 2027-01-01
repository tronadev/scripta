import { create } from "zustand";
import type {
  WorkspaceProviderSyncMeta,
  WorkspaceSession,
} from "../../../core/types/workspace.types";
import type { FileTab, TabGroup } from "../../../core/types/file.types";
import type { VaultEncryptedBlob } from "../../../core/utils/cryptoUtils";
import { generateUUID } from "../../../core/utils/uuid";
import {
  loadWorkspaces,
  saveWorkspace,
  deleteWorkspace as idbDeleteWorkspace,
  saveActiveWorkspaceId,
  loadActiveWorkspaceId,
} from "../../../core/utils/idbStorage";

export interface WorkspaceSessionSnapshot {
  tabs: FileTab[];
  activeTabId: string | null;
  tabGroups?: TabGroup[];
}

export interface EncryptedWorkspaceSnapshot {
  encryptedPayload: VaultEncryptedBlob;
  tabCount: number;
}

export interface WorkspaceStoreState {
  workspaces: WorkspaceSession[];
  activeWorkspaceId: string | null;
  isLoading: boolean;

  initWorkspaces: (
    initialSnapshot?: WorkspaceSessionSnapshot,
    preferredWorkspaceId?: string | null,
  ) => Promise<void>;
  persistActiveSnapshot: (snapshot: WorkspaceSessionSnapshot) => Promise<void>;
  persistActiveEncryptedSnapshot: (
    snapshot: EncryptedWorkspaceSnapshot,
  ) => Promise<void>;
  upsertWorkspace: (workspace: WorkspaceSession) => Promise<WorkspaceSession>;
  setActiveWorkspace: (workspaceId: string) => Promise<void>;
  renameWorkspace: (workspaceId: string, newName: string) => Promise<void>;
  updateWorkspaceInfo: (
    workspaceId: string,
    info: { name?: string; description?: string },
  ) => Promise<void>;
  duplicateWorkspace: (
    workspaceId: string,
    newName: string,
  ) => Promise<WorkspaceSession>;
  removeWorkspace: (workspaceId: string) => Promise<WorkspaceSession | null>;
  appendTabToWorkspace: (
    targetWorkspaceId: string,
    tab: FileTab,
  ) => Promise<void>;
  updateWorkspaceSyncMeta: (
    workspaceId: string,
    providerId: string,
    meta: Partial<WorkspaceProviderSyncMeta> & { remotePath?: string },
  ) => Promise<void>;
  markWorkspaceSynced: (
    workspaceId: string,
    provider: string,
    timestamp?: number,
  ) => Promise<void>;
}

const workspaceWriteQueues = new Map<string, Promise<void>>();

/**
 * Serializes async IndexedDB + store mutations per workspaceId so concurrent
 * saves (e.g. debounced tab snapshot vs. cloud sync metadata update) never
 * overwrite each other with stale snapshots.
 */
function enqueueWorkspaceWrite<T>(
  workspaceId: string,
  task: () => Promise<T>,
): Promise<T> {
  const prev = workspaceWriteQueues.get(workspaceId) ?? Promise.resolve();
  const resultPromise = prev.then(task, task);
  const settledPromise = resultPromise.then(
    () => undefined,
    () => undefined,
  );
  const cleanupPromise = settledPromise.finally(() => {
    if (workspaceWriteQueues.get(workspaceId) === cleanupPromise) {
      workspaceWriteQueues.delete(workspaceId);
    }
  });
  workspaceWriteQueues.set(workspaceId, cleanupPromise);
  return resultPromise;
}

/**
 * Pure Workspace domain store.
 * Intentionally decoupled from useEditorStore — cross-store coordination lives in
 * `src/app/coordinators/workspaceCoordinator.ts`.
 */
export const useWorkspaceStore = create<WorkspaceStoreState>((set, get) => ({
  workspaces: [],
  activeWorkspaceId: null,
  isLoading: true,

  initWorkspaces: async (initialSnapshot, preferredWorkspaceId) => {
    try {
      const storedWorkspaces = await loadWorkspaces();
      let activeId = await loadActiveWorkspaceId();

      if (storedWorkspaces.length === 0) {
        const defaultWs: WorkspaceSession = {
          id: generateUUID(),
          name: "Default",
          description: "Default primary workspace",
          createdAt: Date.now(),
          updatedAt: Date.now(),
          localRevision: 1,
          activeTabId: initialSnapshot?.activeTabId ?? null,
          tabs: initialSnapshot?.tabs ?? [],
          tabGroups: initialSnapshot?.tabGroups ?? [],
          tabCount: initialSnapshot?.tabs.length ?? 0,
        };

        await saveWorkspace(defaultWs);
        await saveActiveWorkspaceId(defaultWs.id);

        set({
          workspaces: [defaultWs],
          activeWorkspaceId: defaultWs.id,
          isLoading: false,
        });
        return;
      }

      if (
        preferredWorkspaceId &&
        storedWorkspaces.some((w) => w.id === preferredWorkspaceId)
      ) {
        if (activeId !== preferredWorkspaceId) {
          activeId = preferredWorkspaceId;
          await saveActiveWorkspaceId(activeId);
        }
      } else if (!activeId || !storedWorkspaces.some((w) => w.id === activeId)) {
        activeId = storedWorkspaces[0].id;
        await saveActiveWorkspaceId(activeId);
      }

      set({
        workspaces: storedWorkspaces,
        activeWorkspaceId: activeId,
        isLoading: false,
      });
    } catch (err) {
      console.warn("Failed to initialize workspaces", err);
      set({ isLoading: false });
    }
  },

  persistActiveSnapshot: async (snapshot) => {
    const activeWorkspaceId = get().activeWorkspaceId;
    if (!activeWorkspaceId) return;

    await enqueueWorkspaceWrite(activeWorkspaceId, async () => {
      const currentWs = get().workspaces.find(
        (w) => w.id === activeWorkspaceId,
      );
      if (!currentWs) return;
      // Safety guard: never overwrite an encrypted workspace with plaintext tabs.
      if (currentWs.vault) return;

      const patch = {
        updatedAt: Date.now(),
        localRevision: (currentWs.localRevision ?? 0) + 1,
        activeTabId: snapshot.activeTabId,
        tabs: snapshot.tabs,
        tabGroups: snapshot.tabGroups,
        tabCount: snapshot.tabs.length,
      };
      const updatedWs: WorkspaceSession = {
        ...currentWs,
        ...patch,
      };

      await saveWorkspace(updatedWs);

      set((state) => ({
        workspaces: state.workspaces.map((w) =>
          w.id === activeWorkspaceId ? { ...w, ...patch } : w,
        ),
      }));
    });
  },

  persistActiveEncryptedSnapshot: async (snapshot) => {
    const activeWorkspaceId = get().activeWorkspaceId;
    if (!activeWorkspaceId) return;

    await enqueueWorkspaceWrite(activeWorkspaceId, async () => {
      const currentWs = get().workspaces.find(
        (w) => w.id === activeWorkspaceId,
      );
      if (!currentWs || !currentWs.vault) return;

      const patch = {
        updatedAt: Date.now(),
        localRevision: (currentWs.localRevision ?? 0) + 1,
        description: undefined,
        activeTabId: null,
        tabs: [] as FileTab[],
        tabGroups: [] as TabGroup[],
        encryptedPayload: snapshot.encryptedPayload,
        tabCount: snapshot.tabCount,
      };
      const updatedWs: WorkspaceSession = {
        ...currentWs,
        ...patch,
      };

      await saveWorkspace(updatedWs);

      set((state) => ({
        workspaces: state.workspaces.map((w) =>
          w.id === activeWorkspaceId ? { ...w, ...patch } : w,
        ),
      }));
    });
  },

  upsertWorkspace: async (workspace) => {
    return enqueueWorkspaceWrite(workspace.id, async () => {
      await saveWorkspace(workspace);
      set((state) => {
        const exists = state.workspaces.some((w) => w.id === workspace.id);
        return {
          workspaces: exists
            ? state.workspaces.map((w) =>
                w.id === workspace.id ? workspace : w,
              )
            : [...state.workspaces, workspace],
        };
      });
      return workspace;
    });
  },

  setActiveWorkspace: async (workspaceId) => {
    await saveActiveWorkspaceId(workspaceId);
    set({ activeWorkspaceId: workspaceId });
  },

  renameWorkspace: async (workspaceId, newName) => {
    await enqueueWorkspaceWrite(workspaceId, async () => {
      const ws = get().workspaces.find((w) => w.id === workspaceId);
      if (!ws) return;

      const trimmed = newName.trim();
      if (!trimmed || trimmed === ws.name) return;

      const patch = {
        name: trimmed,
        updatedAt: Date.now(),
        localRevision: (ws.localRevision ?? 0) + 1,
      };
      const updatedWs: WorkspaceSession = {
        ...ws,
        ...patch,
      };

      await saveWorkspace(updatedWs);
      set((state) => ({
        workspaces: state.workspaces.map((w) =>
          w.id === workspaceId ? { ...w, ...patch } : w,
        ),
      }));
    });
  },

  updateWorkspaceInfo: async (workspaceId, info) => {
    await enqueueWorkspaceWrite(workspaceId, async () => {
      const ws = get().workspaces.find((w) => w.id === workspaceId);
      if (!ws) return;

      const patch = {
        ...(info.name !== undefined
          ? { name: info.name.trim() || ws.name }
          : {}),
        ...(info.description !== undefined
          ? { description: info.description }
          : {}),
        updatedAt: Date.now(),
        localRevision: (ws.localRevision ?? 0) + 1,
      };
      const updatedWs: WorkspaceSession = {
        ...ws,
        ...patch,
      };

      await saveWorkspace(updatedWs);
      set((state) => ({
        workspaces: state.workspaces.map((w) =>
          w.id === workspaceId ? { ...w, ...patch } : w,
        ),
      }));
    });
  },

  duplicateWorkspace: async (workspaceId, newName) => {
    const { workspaces } = get();
    const sourceWs = workspaces.find((w) => w.id === workspaceId);
    if (!sourceWs) throw new Error("Workspace not found");

    const duplicatedWs: WorkspaceSession = {
      ...sourceWs,
      id: generateUUID(),
      name: newName.trim() || `${sourceWs.name} (Copy)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      localRevision: 1,
      syncMetaByProvider: undefined,
      lastSyncedAt: undefined,
      lastSyncedProvider: undefined,
      tabs: sourceWs.tabs.map((t) => ({ ...t, id: generateUUID() })),
    };
    duplicatedWs.activeTabId = duplicatedWs.tabs[0]?.id || null;
    if (!duplicatedWs.vault) {
      duplicatedWs.tabCount = duplicatedWs.tabs.length;
    }

    await saveWorkspace(duplicatedWs);
    set((state) => ({
      workspaces: [...state.workspaces, duplicatedWs],
    }));

    return duplicatedWs;
  },

  removeWorkspace: async (workspaceId) => {
    return enqueueWorkspaceWrite(workspaceId, async () => {
      const { workspaces, activeWorkspaceId } = get();
      if (workspaces.length <= 1) {
        throw new Error("Cannot delete the only workspace");
      }

      const remaining = workspaces.filter((w) => w.id !== workspaceId);
      await idbDeleteWorkspace(workspaceId);

      if (activeWorkspaceId === workspaceId) {
        const nextWs = remaining[0];
        await saveActiveWorkspaceId(nextWs.id);
        set((state) => ({
          workspaces: state.workspaces.filter((w) => w.id !== workspaceId),
          activeWorkspaceId: nextWs.id,
        }));
        return nextWs;
      }

      set((state) => ({
        workspaces: state.workspaces.filter((w) => w.id !== workspaceId),
      }));
      return null;
    });
  },

  appendTabToWorkspace: async (targetWorkspaceId, tab) => {
    await enqueueWorkspaceWrite(targetWorkspaceId, async () => {
      const targetWs = get().workspaces.find((w) => w.id === targetWorkspaceId);
      if (!targetWs) return;
      if (targetWs.vault) {
        throw new Error(
          "Cannot move a tab into a locked encrypted workspace. Unlock it first.",
        );
      }

      const patch = {
        updatedAt: Date.now(),
        localRevision: (targetWs.localRevision ?? 0) + 1,
        tabs: [...targetWs.tabs, tab],
        tabCount: targetWs.tabs.length + 1,
      };
      const updatedTargetWs: WorkspaceSession = {
        ...targetWs,
        ...patch,
      };
      await saveWorkspace(updatedTargetWs);
      set((state) => ({
        workspaces: state.workspaces.map((w) =>
          w.id === targetWorkspaceId ? { ...w, ...patch } : w,
        ),
      }));
    });
  },

  updateWorkspaceSyncMeta: async (workspaceId, providerId, meta) => {
    await enqueueWorkspaceWrite(workspaceId, async () => {
      const targetWs = get().workspaces.find((w) => w.id === workspaceId);
      if (!targetWs) return;

      const existing = targetWs.syncMetaByProvider?.[providerId];
      const nextMeta: WorkspaceProviderSyncMeta = {
        providerId,
        remotePath:
          meta.remotePath ??
          existing?.remotePath ??
          `workspaces/${workspaceId}.scripta.json`,
        baseRemoteRev: meta.baseRemoteRev ?? existing?.baseRemoteRev,
        lastSyncedAt: meta.lastSyncedAt ?? existing?.lastSyncedAt ?? Date.now(),
        lastSyncedRevision:
          meta.lastSyncedRevision ??
          existing?.lastSyncedRevision ??
          (targetWs.localRevision ?? 0),
        lastSyncedHash: meta.lastSyncedHash ?? existing?.lastSyncedHash,
        lastSyncedTabHashes:
          meta.lastSyncedTabHashes ?? existing?.lastSyncedTabHashes,
        status: meta.status ?? existing?.status ?? "synced",
        lastError: meta.lastError,
      };

      const syncedFields =
        nextMeta.status === "synced"
          ? {
              lastSyncedAt: nextMeta.lastSyncedAt,
              lastSyncedProvider: providerId,
            }
          : {};

      const updatedWs: WorkspaceSession = {
        ...targetWs,
        syncMetaByProvider: {
          ...(targetWs.syncMetaByProvider ?? {}),
          [providerId]: nextMeta,
        },
        ...syncedFields,
      };

      await saveWorkspace(updatedWs);
      set((state) => ({
        workspaces: state.workspaces.map((w) =>
          w.id === workspaceId
            ? {
                ...w,
                syncMetaByProvider: {
                  ...(w.syncMetaByProvider ?? {}),
                  [providerId]: nextMeta,
                },
                ...syncedFields,
              }
            : w,
        ),
      }));
    });
  },

  markWorkspaceSynced: async (workspaceId, provider, timestamp) => {
    const syncedAt = timestamp || Date.now();
    await get().updateWorkspaceSyncMeta(workspaceId, provider, {
      lastSyncedAt: syncedAt,
      status: "synced",
    });
  },
}));
