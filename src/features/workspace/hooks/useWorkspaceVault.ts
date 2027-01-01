import { useSyncExternalStore } from "react";
import { workspaceKeyring } from "../security/workspaceKeyring";
import { useWorkspaceStore } from "../store/workspaceStore";

/**
 * Reactive hook returning keyring version so components re-render
 * whenever any Encrypted Workspace is locked or unlocked.
 */
export function useWorkspaceKeyringVersion(): number {
  return useSyncExternalStore(
    workspaceKeyring.subscribe,
    workspaceKeyring.getVersion,
    workspaceKeyring.getVersion,
  );
}

/**
 * Returns whether the given workspace ID is an Encrypted Workspace currently locked.
 */
export function useIsWorkspaceLocked(workspaceId?: string | null): boolean {
  useWorkspaceKeyringVersion();
  const ws = useWorkspaceStore((s) =>
    workspaceId ? s.workspaces.find((w) => w.id === workspaceId) : undefined,
  );
  if (!ws?.vault) return false;
  return !workspaceKeyring.hasKey(ws.id);
}
