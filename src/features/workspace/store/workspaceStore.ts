import { create } from "zustand";
import type { WorkspaceSession } from "../../../core/types/workspace.types";
import type { FileTab, TabGroup } from "../../../core/types/file.types";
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

export interface WorkspaceStoreState {
  workspaces: WorkspaceSession[];
  activeWorkspaceId: string | null;
  isLoading: boolean;

  initWorkspaces: (initialSnapshot?: WorkspaceSessionSnapshot) => Promise<void>;
  persistActiveSnapshot: (snapshot: WorkspaceSessionSnapshot) => Promise<void>;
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
  markWorkspaceSynced: (
    workspaceId: string,
    provider: "dropbox" | "github",
    timestamp?: number,
  ) => Promise<void>;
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

  initWorkspaces: async (initialSnapshot) => {
    try {
      const storedWorkspaces = await loadWorkspaces();
      let activeId = await loadActiveWorkspaceId();

      if (storedWorkspaces.length === 0) {
        const defaultWs: WorkspaceSession = {
          id: crypto.randomUUID(),
          name: "Default",
          description: "Default primary workspace",
          createdAt: Date.now(),
          updatedAt: Date.now(),
          activeTabId: initialSnapshot?.activeTabId ?? null,
          tabs: initialSnapshot?.tabs ?? [],
          tabGroups: initialSnapshot?.tabGroups ?? [],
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

      if (!activeId || !storedWorkspaces.some((w) => w.id === activeId)) {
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
    const { activeWorkspaceId, workspaces } = get();
    if (!activeWorkspaceId) return;

    const currentWs = workspaces.find((w) => w.id === activeWorkspaceId);
    if (!currentWs) return;

    const updatedWs: WorkspaceSession = {
      ...currentWs,
      updatedAt: Date.now(),
      activeTabId: snapshot.activeTabId,
      tabs: snapshot.tabs,
      tabGroups: snapshot.tabGroups,
    };

    await saveWorkspace(updatedWs);

    set((state) => ({
      workspaces: state.workspaces.map((w) =>
        w.id === activeWorkspaceId ? updatedWs : w,
      ),
    }));
  },

  upsertWorkspace: async (workspace) => {
    await saveWorkspace(workspace);
    set((state) => {
      const exists = state.workspaces.some((w) => w.id === workspace.id);
      return {
        workspaces: exists
          ? state.workspaces.map((w) => (w.id === workspace.id ? workspace : w))
          : [...state.workspaces, workspace],
      };
    });
    return workspace;
  },

  setActiveWorkspace: async (workspaceId) => {
    await saveActiveWorkspaceId(workspaceId);
    set({ activeWorkspaceId: workspaceId });
  },

  renameWorkspace: async (workspaceId, newName) => {
    const { workspaces } = get();
    const ws = workspaces.find((w) => w.id === workspaceId);
    if (!ws) return;

    const trimmed = newName.trim();
    if (!trimmed || trimmed === ws.name) return;

    const updatedWs: WorkspaceSession = {
      ...ws,
      name: trimmed,
      updatedAt: Date.now(),
    };

    await saveWorkspace(updatedWs);
    set((state) => ({
      workspaces: state.workspaces.map((w) =>
        w.id === workspaceId ? updatedWs : w,
      ),
    }));
  },

  updateWorkspaceInfo: async (workspaceId, info) => {
    const { workspaces } = get();
    const ws = workspaces.find((w) => w.id === workspaceId);
    if (!ws) return;

    const updatedWs: WorkspaceSession = {
      ...ws,
      ...(info.name !== undefined ? { name: info.name.trim() || ws.name } : {}),
      ...(info.description !== undefined
        ? { description: info.description }
        : {}),
      updatedAt: Date.now(),
    };

    await saveWorkspace(updatedWs);
    set((state) => ({
      workspaces: state.workspaces.map((w) =>
        w.id === workspaceId ? updatedWs : w,
      ),
    }));
  },

  duplicateWorkspace: async (workspaceId, newName) => {
    const { workspaces } = get();
    const sourceWs = workspaces.find((w) => w.id === workspaceId);
    if (!sourceWs) throw new Error("Workspace not found");

    const duplicatedWs: WorkspaceSession = {
      ...sourceWs,
      id: crypto.randomUUID(),
      name: newName.trim() || `${sourceWs.name} (Copy)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      tabs: sourceWs.tabs.map((t) => ({ ...t, id: crypto.randomUUID() })),
    };
    duplicatedWs.activeTabId = duplicatedWs.tabs[0]?.id || null;

    await saveWorkspace(duplicatedWs);
    set((state) => ({
      workspaces: [...state.workspaces, duplicatedWs],
    }));

    return duplicatedWs;
  },

  removeWorkspace: async (workspaceId) => {
    const { workspaces, activeWorkspaceId } = get();
    if (workspaces.length <= 1) {
      throw new Error("Cannot delete the only workspace");
    }

    const remaining = workspaces.filter((w) => w.id !== workspaceId);
    await idbDeleteWorkspace(workspaceId);

    if (activeWorkspaceId === workspaceId) {
      const nextWs = remaining[0];
      await saveActiveWorkspaceId(nextWs.id);
      set({
        workspaces: remaining,
        activeWorkspaceId: nextWs.id,
      });
      return nextWs;
    }

    set({ workspaces: remaining });
    return null;
  },

  appendTabToWorkspace: async (targetWorkspaceId, tab) => {
    const targetWs = get().workspaces.find((w) => w.id === targetWorkspaceId);
    if (!targetWs) return;

    const updatedTargetWs: WorkspaceSession = {
      ...targetWs,
      updatedAt: Date.now(),
      tabs: [...targetWs.tabs, tab],
    };
    await saveWorkspace(updatedTargetWs);
    set((state) => ({
      workspaces: state.workspaces.map((w) =>
        w.id === targetWorkspaceId ? updatedTargetWs : w,
      ),
    }));
  },

  markWorkspaceSynced: async (workspaceId, provider, timestamp) => {
    const { workspaces } = get();
    const targetWs = workspaces.find((w) => w.id === workspaceId);
    if (!targetWs) return;

    const syncedAt = timestamp || Date.now();
    const updatedWs: WorkspaceSession = {
      ...targetWs,
      lastSyncedAt: syncedAt,
      lastSyncedProvider: provider,
    };

    await saveWorkspace(updatedWs);
    set((state) => ({
      workspaces: state.workspaces.map((w) =>
        w.id === workspaceId ? updatedWs : w,
      ),
    }));
  },
}));
