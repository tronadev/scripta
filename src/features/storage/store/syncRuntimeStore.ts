import { create } from "zustand";

export type SyncRuntimePhase =
  | "idle"
  | "syncing"
  | "synced"
  | "dirty"
  | "conflict"
  | "error"
  | "paused-locked"
  | "offline"
  | "auth-expired";

export interface WorkspaceSyncRuntimeState {
  phase: SyncRuntimePhase;
  providerId?: string;
  lastSyncedAt?: number;
  lastError?: string;
  nextRetryAt?: number;
}

interface SyncRuntimeStoreState {
  byWorkspace: Record<string, WorkspaceSyncRuntimeState>;
  setStatus: (
    workspaceId: string,
    patch: Partial<WorkspaceSyncRuntimeState> & { phase: SyncRuntimePhase },
  ) => void;
  clearWorkspace: (workspaceId: string) => void;
}

export const useSyncRuntimeStore = create<SyncRuntimeStoreState>((set) => ({
  byWorkspace: {},

  setStatus: (workspaceId, patch) => {
    set((state) => ({
      byWorkspace: {
        ...state.byWorkspace,
        [workspaceId]: {
          ...state.byWorkspace[workspaceId],
          ...patch,
          lastError:
            patch.phase === "synced" || patch.phase === "syncing"
              ? undefined
              : patch.lastError,
        },
      },
    }));
  },

  clearWorkspace: (workspaceId) => {
    set((state) => {
      const next = { ...state.byWorkspace };
      delete next[workspaceId];
      return { byWorkspace: next };
    });
  },
}));
