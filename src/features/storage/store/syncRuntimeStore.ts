import { create } from "zustand";
import type { WorkspaceSession } from "../../../core/types/workspace.types";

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

/**
 * Resolves the effective sync state for UI indicators by combining the
 * in-memory runtime status with persisted per-provider conflict metadata.
 * Ensures conflicts survive page reloads and appear even when auto-sync is off.
 */
export function resolveEffectiveSyncState(
  workspace: Pick<WorkspaceSession, "syncMetaByProvider"> | undefined,
  runtime: WorkspaceSyncRuntimeState | undefined,
): WorkspaceSyncRuntimeState | undefined {
  if (runtime?.phase === "syncing" || runtime?.phase === "conflict") {
    return runtime;
  }

  const metaEntries = workspace?.syncMetaByProvider
    ? Object.entries(workspace.syncMetaByProvider)
    : [];
  const conflicted = metaEntries.find(([, meta]) => meta?.status === "conflict");
  if (conflicted) {
    const [providerId, meta] = conflicted;
    return {
      phase: "conflict",
      providerId,
      lastError:
        meta.lastError ||
        "Both local and cloud changed. Auto-sync is paused until you resolve this conflict.",
    };
  }

  return runtime;
}
