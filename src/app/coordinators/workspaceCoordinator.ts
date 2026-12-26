import type { WorkspaceSession } from "../../core/types/workspace.types";
import type { FileTab } from "../../core/types/file.types";
import { useEditorStore, cancelPendingSessionSave } from "../../features/tabs/store";
import { registerSessionPersistListener } from "../../features/tabs/slices/sessionHelpers";
import { useWorkspaceStore } from "../../features/workspace/store/workspaceStore";

function captureEditorSnapshot() {
  const { tabs, activeTabId, tabGroups } = useEditorStore.getState();
  return { tabs, activeTabId, tabGroups };
}

function hydrateEditorFromWorkspace(workspace: WorkspaceSession): void {
  if (workspace.tabs.length === 0) {
    useEditorStore.getState().closeAllTabs();
  } else {
    useEditorStore
      .getState()
      .hydrateSession(
        workspace.tabs,
        workspace.activeTabId,
        workspace.tabGroups || [],
      );
  }
}

let unsubscribeSessionSync: (() => void) | null = null;

/**
 * Application-layer coordinator orchestrating cross-store workflows between
 * `useEditorStore` (tabs) and `useWorkspaceStore` (workspaces).
 * Eliminates the circular dependency between the two domain stores.
 */
export const workspaceCoordinator = {
  async init(): Promise<void> {
    await useWorkspaceStore.getState().initWorkspaces(captureEditorSnapshot());
    if (!unsubscribeSessionSync) {
      unsubscribeSessionSync = registerSessionPersistListener(() => {
        void useWorkspaceStore
          .getState()
          .persistActiveSnapshot(captureEditorSnapshot());
      });
    }
  },

  dispose(): void {
    unsubscribeSessionSync?.();
    unsubscribeSessionSync = null;
  },

  async saveCurrentWorkspaceState(): Promise<void> {
    useEditorStore.getState().flushCurrentTabContent?.();
    await useWorkspaceStore
      .getState()
      .persistActiveSnapshot(captureEditorSnapshot());
  },

  async switchWorkspace(workspaceId: string): Promise<void> {
    const { activeWorkspaceId, workspaces } = useWorkspaceStore.getState();
    if (workspaceId === activeWorkspaceId) return;

    const targetWs = workspaces.find((w) => w.id === workspaceId);
    if (!targetWs) return;

    if (activeWorkspaceId) {
      await workspaceCoordinator.saveCurrentWorkspaceState();
    }

    cancelPendingSessionSave();
    hydrateEditorFromWorkspace(targetWs);
    await useWorkspaceStore.getState().setActiveWorkspace(workspaceId);
  },

  async createWorkspace(
    name: string,
    description?: string,
  ): Promise<WorkspaceSession> {
    const { activeWorkspaceId } = useWorkspaceStore.getState();
    if (activeWorkspaceId) {
      await workspaceCoordinator.saveCurrentWorkspaceState();
    }

    const freshTabId = crypto.randomUUID();
    const initialTabs: FileTab[] = [
      {
        id: freshTabId,
        name: "welcome.md",
        content: "# New Workspace\n\nStart writing or open files here...",
        savedContent: "# New Workspace\n\nStart writing or open files here...",
        language: "markdown",
        isModified: false,
        encoding: "UTF-8",
        lineEnding: "LF",
        previewType: "markdown",
        cursorPos: { line: 1, col: 1, selectedChars: 0 },
      },
    ];

    const newWs: WorkspaceSession = {
      id: crypto.randomUUID(),
      name: name.trim() || "Untitled Workspace",
      description: description?.trim() || "",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      activeTabId: freshTabId,
      tabs: initialTabs,
      tabGroups: [],
    };

    cancelPendingSessionSave();
    await useWorkspaceStore.getState().upsertWorkspace(newWs);
    await useWorkspaceStore.getState().setActiveWorkspace(newWs.id);
    useEditorStore.getState().hydrateSession(initialTabs, freshTabId, []);

    return newWs;
  },

  async deleteWorkspace(workspaceId: string): Promise<void> {
    cancelPendingSessionSave();
    const nextActiveWs = await useWorkspaceStore
      .getState()
      .removeWorkspace(workspaceId);
    if (nextActiveWs) {
      hydrateEditorFromWorkspace(nextActiveWs);
    }
  },

  async applyWorkspaceSession(
    workspace: WorkspaceSession,
    isNewCopy = false,
  ): Promise<WorkspaceSession> {
    cancelPendingSessionSave();

    const targetWs: WorkspaceSession = isNewCopy
      ? {
          ...workspace,
          id: crypto.randomUUID(),
          name: `${workspace.name} (Cloud Copy)`,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          tabs: workspace.tabs.map((t) => ({ ...t, id: crypto.randomUUID() })),
        }
      : {
          ...workspace,
          updatedAt: Date.now(),
        };

    if (isNewCopy) {
      targetWs.activeTabId = targetWs.tabs[0]?.id || null;
    }

    await useWorkspaceStore.getState().upsertWorkspace(targetWs);
    await useWorkspaceStore.getState().setActiveWorkspace(targetWs.id);
    hydrateEditorFromWorkspace(targetWs);

    return targetWs;
  },

  async moveTabToWorkspace(
    tabId: string,
    targetWorkspaceId: string,
  ): Promise<void> {
    const tabToMove = useEditorStore.getState().extractTab(tabId);
    if (!tabToMove) return;
    await useWorkspaceStore
      .getState()
      .appendTabToWorkspace(targetWorkspaceId, tabToMove);
  },
};
