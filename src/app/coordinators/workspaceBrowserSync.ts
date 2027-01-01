import { useSettingsStore } from "../../features/settings/store/settingsStore";
import { useWorkspaceStore } from "../../features/workspace/store/workspaceStore";
import {
  clearWorkspaceIdFromUrl,
  readWorkspaceIdFromUrl,
  syncWorkspaceDocumentTitle,
  syncWorkspaceIdToUrl,
  type WorkspaceUrlHistoryMode,
} from "../../features/workspace/utils/workspaceUrl";

let unsubscribeSettings: (() => void) | null = null;
let unsubscribeWorkspace: (() => void) | null = null;
let isPopStateBound = false;
let onNavigateCallback: ((workspaceId: string) => Promise<void>) | null = null;

let lastEnabled: boolean | null = null;
let lastWorkspaceId: string | null = null;
let pendingHistoryMode: WorkspaceUrlHistoryMode | null = null;

function isEnabled(): boolean {
  return Boolean(useSettingsStore.getState().settings.syncWorkspaceUrlAndTitle);
}

function getActiveWorkspaceMeta(): { id: string | null; name: string | null } {
  const { workspaces, activeWorkspaceId } = useWorkspaceStore.getState();
  const ws = workspaces.find((w) => w.id === activeWorkspaceId);
  return {
    id: ws?.id ?? null,
    name: ws?.name ?? null,
  };
}

function applyBrowserState(explicitMode?: WorkspaceUrlHistoryMode): void {
  const enabled = isEnabled();
  const { id, name } = getActiveWorkspaceMeta();

  if (!enabled) {
    if (lastEnabled !== false) {
      clearWorkspaceIdFromUrl();
      syncWorkspaceDocumentTitle(null);
    }
    lastEnabled = false;
    lastWorkspaceId = id;
    pendingHistoryMode = null;
    return;
  }

  const mode: WorkspaceUrlHistoryMode =
    explicitMode ??
    pendingHistoryMode ??
    (lastEnabled === true && lastWorkspaceId !== null && id !== lastWorkspaceId
      ? "push"
      : "replace");

  pendingHistoryMode = null;
  lastEnabled = true;
  lastWorkspaceId = id;

  syncWorkspaceDocumentTitle(name);
  if (id) {
    syncWorkspaceIdToUrl(id, mode);
  }
}

function handlePopState(): void {
  if (!isEnabled()) return;
  const targetId = readWorkspaceIdFromUrl();
  const { workspaces, activeWorkspaceId } = useWorkspaceStore.getState();

  if (!targetId || !workspaces.some((w) => w.id === targetId)) {
    // URL points to a missing/deleted workspace — repair address bar cleanly.
    if (activeWorkspaceId) {
      syncWorkspaceIdToUrl(activeWorkspaceId, "replace");
    }
    return;
  }

  if (targetId === activeWorkspaceId) return;
  pendingHistoryMode = "none";
  void onNavigateCallback?.(targetId);
}

/**
 * Single owner of workspace <-> browser URL (`?ws=`) and `document.title` sync.
 * Driven reactively by `useWorkspaceStore` and `useSettingsStore` plus `popstate`.
 */
export const workspaceBrowserSync = {
  readInitialWorkspaceId(): string | null {
    return isEnabled() ? readWorkspaceIdFromUrl() : null;
  },

  setNextHistoryMode(mode: WorkspaceUrlHistoryMode): void {
    pendingHistoryMode = mode;
  },

  start(onNavigate: (workspaceId: string) => Promise<void>): void {
    onNavigateCallback = onNavigate;
    applyBrowserState("replace");

    if (!unsubscribeSettings) {
      unsubscribeSettings = useSettingsStore.subscribe((state, prevState) => {
        if (
          state.settings.syncWorkspaceUrlAndTitle !==
          prevState.settings.syncWorkspaceUrlAndTitle
        ) {
          applyBrowserState("replace");
        }
      });
    }

    if (!unsubscribeWorkspace) {
      unsubscribeWorkspace = useWorkspaceStore.subscribe((state, prevState) => {
        const prevActive = prevState.workspaces.find(
          (w) => w.id === prevState.activeWorkspaceId,
        );
        const nextActive = state.workspaces.find(
          (w) => w.id === state.activeWorkspaceId,
        );
        if (
          state.activeWorkspaceId !== prevState.activeWorkspaceId ||
          nextActive?.name !== prevActive?.name
        ) {
          applyBrowserState();
        }
      });
    }

    if (typeof window !== "undefined" && !isPopStateBound) {
      window.addEventListener("popstate", handlePopState);
      isPopStateBound = true;
    }
  },

  stop(): void {
    if (typeof window !== "undefined" && isPopStateBound) {
      window.removeEventListener("popstate", handlePopState);
      isPopStateBound = false;
    }
    unsubscribeSettings?.();
    unsubscribeSettings = null;
    unsubscribeWorkspace?.();
    unsubscribeWorkspace = null;
    onNavigateCallback = null;
    lastEnabled = null;
    lastWorkspaceId = null;
    pendingHistoryMode = null;
  },
};
