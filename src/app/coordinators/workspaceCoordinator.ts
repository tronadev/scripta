import { clearRawBuffers } from "../../core/encoding";
import { generateUUID } from "../../core/utils/uuid";
import type { WorkspaceSession } from "../../core/types/workspace.types";
import type { FileTab, TabGroup } from "../../core/types/file.types";
import {
  changeVaultPassword,
  createVaultKeyConfig,
  decryptWithDek,
  encryptWithDek,
  unwrapVaultDek,
} from "../../core/utils/cryptoUtils";
import { useEditorStore, cancelPendingSessionSave } from "../../features/tabs/store";
import {
  clearPlaintextSession,
  registerSessionPersistGuard,
  registerSessionPersistListener,
  registerTabMutationGuard,
} from "../../features/tabs/slices/sessionHelpers";
import { useWorkspaceStore } from "../../features/workspace/store/workspaceStore";
import { workspaceKeyring } from "../../features/workspace/security/workspaceKeyring";
import { useSettingsStore } from "../../features/settings/store/settingsStore";
import { workspaceBrowserSync } from "./workspaceBrowserSync";

export interface DecryptedWorkspaceContent {
  description?: string;
  activeTabId: string | null;
  tabs: FileTab[];
  tabGroups?: TabGroup[];
}

function sanitizeTabs(tabs: FileTab[]): FileTab[] {
  return tabs.map((tab) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { fileHandle, ...rest } = tab;
    return rest;
  });
}

function captureEditorSnapshot() {
  const { tabs, activeTabId, tabGroups } = useEditorStore.getState();
  return { tabs, activeTabId, tabGroups };
}

function wipeEditorTabsInMemory(): void {
  cancelPendingSessionSave();
  clearRawBuffers();
  useEditorStore.setState({
    tabs: [],
    tabGroups: [],
    activeTabId: null,
    recentTabIds: [],
  });
}

function hydrateEditorFromContent(content: DecryptedWorkspaceContent): void {
  if (content.tabs.length === 0) {
    wipeEditorTabsInMemory();
  } else {
    useEditorStore
      .getState()
      .hydrateSession(
        content.tabs,
        content.activeTabId,
        content.tabGroups || [],
      );
  }
}

function getActiveWorkspace(): WorkspaceSession | undefined {
  const { workspaces, activeWorkspaceId } = useWorkspaceStore.getState();
  return workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
}

function isWorkspaceEncrypted(ws: WorkspaceSession | undefined): boolean {
  return Boolean(ws?.vault);
}

let unsubscribeSessionSync: (() => void) | null = null;
let unsubscribeSessionGuard: (() => void) | null = null;
let unsubscribeTabMutationGuard: (() => void) | null = null;

/**
 * Application-layer coordinator orchestrating cross-store workflows between
 * `useEditorStore` (tabs), `useWorkspaceStore` (workspaces), and `workspaceKeyring` (Vault).
 * Eliminates circular dependencies between domain stores and enforces zero-leak
 * persistence for Encrypted Workspaces.
 */
export const workspaceCoordinator = {
  async init(): Promise<void> {
    const urlWorkspaceId = workspaceBrowserSync.readInitialWorkspaceId();
    await useWorkspaceStore
      .getState()
      .initWorkspaces(captureEditorSnapshot(), urlWorkspaceId);

    workspaceBrowserSync.start((workspaceId) =>
      workspaceCoordinator.switchWorkspace(workspaceId),
    );

    const activeWs = getActiveWorkspace();
    if (isWorkspaceEncrypted(activeWs) && activeWs) {
      // Encrypted workspaces start locked on cold boot — never expose plaintext tabs
      if (!workspaceKeyring.hasKey(activeWs.id)) {
        wipeEditorTabsInMemory();
        await clearPlaintextSession();
      }
    }

    const defaultAutoLock =
      useSettingsStore.getState().settings.vaultAutoLockMinutes ?? 15;
    workspaceKeyring.configureIdleAutoLock(defaultAutoLock, (lockedIds) => {
      const currentActiveId = useWorkspaceStore.getState().activeWorkspaceId;
      if (currentActiveId && lockedIds.includes(currentActiveId)) {
        wipeEditorTabsInMemory();
        void clearPlaintextSession();
      }
    });

    if (!unsubscribeSessionGuard) {
      unsubscribeSessionGuard = registerSessionPersistGuard(() => {
        const ws = getActiveWorkspace();
        return !isWorkspaceEncrypted(ws);
      });
    }

    if (!unsubscribeTabMutationGuard) {
      unsubscribeTabMutationGuard = registerTabMutationGuard(() => {
        const activeId = useWorkspaceStore.getState().activeWorkspaceId;
        return !workspaceCoordinator.isWorkspaceLocked(activeId);
      });
    }

    if (!unsubscribeSessionSync) {
      unsubscribeSessionSync = registerSessionPersistListener(() => {
        void workspaceCoordinator.persistActiveSnapshotFromEditor();
      });
    }
  },

  dispose(): void {
    workspaceBrowserSync.stop();
    unsubscribeSessionSync?.();
    unsubscribeSessionSync = null;
    unsubscribeSessionGuard?.();
    unsubscribeSessionGuard = null;
    unsubscribeTabMutationGuard?.();
    unsubscribeTabMutationGuard = null;
    workspaceKeyring.dispose();
  },

  isWorkspaceLocked(workspaceId?: string | null): boolean {
    if (!workspaceId) return false;
    const ws = useWorkspaceStore
      .getState()
      .workspaces.find((w) => w.id === workspaceId);
    if (!ws?.vault) return false;
    return !workspaceKeyring.hasKey(ws.id);
  },

  async persistActiveSnapshotFromEditor(): Promise<void> {
    const activeWs = getActiveWorkspace();
    if (!activeWs) return;

    const snapshot = captureEditorSnapshot();
    if (!activeWs.vault) {
      await useWorkspaceStore.getState().persistActiveSnapshot(snapshot);
      return;
    }

    const dek = workspaceKeyring.getKey(activeWs.id);
    if (!dek) {
      // Locked — never overwrite encrypted payload with empty editor state.
      return;
    }

    const payload: DecryptedWorkspaceContent = {
      description: activeWs.description,
      activeTabId: snapshot.activeTabId,
      tabs: sanitizeTabs(snapshot.tabs),
      tabGroups: snapshot.tabGroups ?? [],
    };
    const encryptedPayload = await encryptWithDek(
      JSON.stringify(payload),
      dek,
    );
    await useWorkspaceStore.getState().persistActiveEncryptedSnapshot({
      encryptedPayload,
      tabCount: snapshot.tabs.length,
    });
  },

  async saveCurrentWorkspaceState(): Promise<void> {
    const activeWs = getActiveWorkspace();
    if (!activeWs) return;
    if (activeWs.vault && !workspaceKeyring.hasKey(activeWs.id)) {
      return;
    }
    useEditorStore.getState().flushCurrentTabContent?.();
    await workspaceCoordinator.persistActiveSnapshotFromEditor();
  },

  async getDecryptedContent(
    workspaceId: string,
  ): Promise<DecryptedWorkspaceContent> {
    const ws = useWorkspaceStore
      .getState()
      .workspaces.find((w) => w.id === workspaceId);
    if (!ws) throw new Error("Workspace not found.");

    if (!ws.vault) {
      return {
        description: ws.description,
        activeTabId: ws.activeTabId,
        tabs: sanitizeTabs(ws.tabs),
        tabGroups: ws.tabGroups ?? [],
      };
    }

    const dek = workspaceKeyring.getKey(ws.id);
    if (!dek) {
      throw new Error("Workspace is locked. Please unlock it first.");
    }
    if (!ws.encryptedPayload) {
      return {
        description: undefined,
        activeTabId: null,
        tabs: [],
        tabGroups: [],
      };
    }
    const json = await decryptWithDek(ws.encryptedPayload, dek);
    return JSON.parse(json) as DecryptedWorkspaceContent;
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

    if (targetWs.vault) {
      await clearPlaintextSession();
      const dek = workspaceKeyring.getKey(targetWs.id);
      if (!dek) {
        wipeEditorTabsInMemory();
        await useWorkspaceStore.getState().setActiveWorkspace(workspaceId);
        return;
      }
      const decrypted = await workspaceCoordinator.getDecryptedContent(
        targetWs.id,
      );
      hydrateEditorFromContent(decrypted);
      await useWorkspaceStore.getState().setActiveWorkspace(workspaceId);
      return;
    }

    hydrateEditorFromContent(targetWs);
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

    const freshTabId = generateUUID();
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
      id: generateUUID(),
      name: name.trim() || "Untitled Workspace",
      description: description?.trim() || "",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      localRevision: 1,
      activeTabId: freshTabId,
      tabs: initialTabs,
      tabGroups: [],
      tabCount: initialTabs.length,
    };

    cancelPendingSessionSave();
    await useWorkspaceStore.getState().upsertWorkspace(newWs);
    await useWorkspaceStore.getState().setActiveWorkspace(newWs.id);
    useEditorStore.getState().hydrateSession(initialTabs, freshTabId, []);

    return newWs;
  },

  async deleteWorkspace(workspaceId: string): Promise<void> {
    cancelPendingSessionSave();
    workspaceKeyring.lock(workspaceId, true);
    if (useWorkspaceStore.getState().activeWorkspaceId === workspaceId) {
      workspaceBrowserSync.setNextHistoryMode("replace");
    }
    const nextActiveWs = await useWorkspaceStore
      .getState()
      .removeWorkspace(workspaceId);
    if (nextActiveWs) {
      if (nextActiveWs.vault) {
        await clearPlaintextSession();
        if (workspaceKeyring.hasKey(nextActiveWs.id)) {
          const decrypted = await workspaceCoordinator.getDecryptedContent(
            nextActiveWs.id,
          );
          hydrateEditorFromContent(decrypted);
        } else {
          wipeEditorTabsInMemory();
        }
      } else {
        hydrateEditorFromContent(nextActiveWs);
      }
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
          id: generateUUID(),
          name: `${workspace.name} (Cloud Copy)`,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          localRevision: 1,
          syncMetaByProvider: undefined,
          lastSyncedAt: undefined,
          lastSyncedProvider: undefined,
          tabs: workspace.vault
            ? []
            : workspace.tabs.map((t) => ({ ...t, id: generateUUID() })),
        }
      : {
          ...workspace,
          updatedAt: workspace.updatedAt || Date.now(),
          localRevision: workspace.localRevision ?? 1,
        };

    if (isNewCopy && !targetWs.vault) {
      targetWs.activeTabId = targetWs.tabs[0]?.id || null;
      targetWs.tabCount = targetWs.tabs.length;
    }

    await useWorkspaceStore.getState().upsertWorkspace(targetWs);
    workspaceBrowserSync.setNextHistoryMode(isNewCopy ? "push" : "replace");
    await useWorkspaceStore.getState().setActiveWorkspace(targetWs.id);

    if (targetWs.vault) {
      await clearPlaintextSession();
      if (workspaceKeyring.hasKey(targetWs.id)) {
        const decrypted = await workspaceCoordinator.getDecryptedContent(
          targetWs.id,
        );
        hydrateEditorFromContent(decrypted);
      } else {
        wipeEditorTabsInMemory();
      }
    } else {
      hydrateEditorFromContent(targetWs);
    }

    return targetWs;
  },

  async moveTabToWorkspace(
    tabId: string,
    targetWorkspaceId: string,
  ): Promise<void> {
    const targetWs = useWorkspaceStore
      .getState()
      .workspaces.find((w) => w.id === targetWorkspaceId);
    if (!targetWs || targetWs.vault) {
      throw new Error("Cannot move tabs into an encrypted workspace.");
    }
    const tabToMove = useEditorStore.getState().extractTab(tabId);
    if (!tabToMove) return;
    await useWorkspaceStore
      .getState()
      .appendTabToWorkspace(targetWorkspaceId, tabToMove);
  },

  // -------------------------------------------------------------------------
  // Encrypted Workspace (Vault) Lifecycle Actions
  // -------------------------------------------------------------------------

  async enableWorkspaceEncryption(
    workspaceId: string,
    password: string,
    options?: { autoLockMinutes?: number; iterations?: number },
  ): Promise<{ recoveryKey: string }> {
    const ws = useWorkspaceStore
      .getState()
      .workspaces.find((w) => w.id === workspaceId);
    if (!ws) throw new Error("Workspace not found.");
    if (ws.vault) throw new Error("Workspace is already encrypted.");

    const isActive = useWorkspaceStore.getState().activeWorkspaceId === ws.id;
    if (isActive) {
      useEditorStore.getState().flushCurrentTabContent?.();
    }
    const snapshot = isActive
      ? captureEditorSnapshot()
      : { tabs: ws.tabs, activeTabId: ws.activeTabId, tabGroups: ws.tabGroups };

    const { dek, config, recoveryKey } = await createVaultKeyConfig(password, {
      includeRecoveryKey: true,
      iterations: options?.iterations,
    });

    const content: DecryptedWorkspaceContent = {
      description: ws.description,
      activeTabId: snapshot.activeTabId,
      tabs: sanitizeTabs(snapshot.tabs),
      tabGroups: snapshot.tabGroups ?? [],
    };
    const encryptedPayload = await encryptWithDek(
      JSON.stringify(content),
      dek,
    );

    const autoLockMinutes =
      options?.autoLockMinutes ??
      useSettingsStore.getState().settings.vaultAutoLockMinutes ??
      15;

    const encryptedWs: WorkspaceSession = {
      ...ws,
      description: undefined,
      activeTabId: null,
      tabs: [],
      tabGroups: [],
      tabCount: snapshot.tabs.length,
      vault: {
        ...config,
        autoLockMinutes,
      },
      encryptedPayload,
      updatedAt: Date.now(),
      localRevision: (ws.localRevision ?? 0) + 1,
    };

    cancelPendingSessionSave();
    workspaceKeyring.setKey(ws.id, dek);
    await useWorkspaceStore.getState().upsertWorkspace(encryptedWs);
    if (isActive) {
      await clearPlaintextSession();
    }

    return { recoveryKey: recoveryKey! };
  },

  async unlockWorkspace(
    workspaceId: string,
    secret: string,
    mode: "password" | "recovery" = "password",
  ): Promise<void> {
    const ws = useWorkspaceStore
      .getState()
      .workspaces.find((w) => w.id === workspaceId);
    if (!ws || !ws.vault) throw new Error("Workspace is not encrypted.");

    const dek = await unwrapVaultDek(ws.vault, secret, mode);
    let decrypted: DecryptedWorkspaceContent = {
      activeTabId: null,
      tabs: [],
      tabGroups: [],
    };

    if (ws.encryptedPayload) {
      const json = await decryptWithDek(ws.encryptedPayload, dek);
      decrypted = JSON.parse(json) as DecryptedWorkspaceContent;
    }

    workspaceKeyring.setKey(ws.id, dek);

    if (useWorkspaceStore.getState().activeWorkspaceId === ws.id) {
      cancelPendingSessionSave();
      await clearPlaintextSession();
      hydrateEditorFromContent(decrypted);
    }
  },

  async lockWorkspace(workspaceId: string): Promise<void> {
    const ws = useWorkspaceStore
      .getState()
      .workspaces.find((w) => w.id === workspaceId);
    if (!ws?.vault) return;

    const isActive = useWorkspaceStore.getState().activeWorkspaceId === ws.id;
    if (isActive && workspaceKeyring.hasKey(ws.id)) {
      await workspaceCoordinator.saveCurrentWorkspaceState();
    }

    workspaceKeyring.lock(ws.id, true);

    if (isActive) {
      wipeEditorTabsInMemory();
      await clearPlaintextSession();
    }
  },

  async changeWorkspacePassword(
    workspaceId: string,
    currentSecret: string,
    newPassword: string,
    mode: "password" | "recovery" = "password",
  ): Promise<void> {
    const ws = useWorkspaceStore
      .getState()
      .workspaces.find((w) => w.id === workspaceId);
    if (!ws || !ws.vault) throw new Error("Workspace is not encrypted.");

    const { config, dek } = await changeVaultPassword(
      ws.vault,
      currentSecret,
      newPassword,
      mode,
    );

    workspaceKeyring.setKey(ws.id, dek);

    const updatedWs: WorkspaceSession = {
      ...ws,
      vault: {
        ...config,
        autoLockMinutes: ws.vault.autoLockMinutes,
      },
      updatedAt: Date.now(),
      localRevision: (ws.localRevision ?? 0) + 1,
    };

    await useWorkspaceStore.getState().upsertWorkspace(updatedWs);
  },

  async disableWorkspaceEncryption(
    workspaceId: string,
    currentSecret: string,
    mode: "password" | "recovery" = "password",
  ): Promise<void> {
    const ws = useWorkspaceStore
      .getState()
      .workspaces.find((w) => w.id === workspaceId);
    if (!ws || !ws.vault) throw new Error("Workspace is not encrypted.");

    const dek = await unwrapVaultDek(ws.vault, currentSecret, mode);
    let decrypted: DecryptedWorkspaceContent = {
      activeTabId: null,
      tabs: [],
      tabGroups: [],
    };
    if (ws.encryptedPayload) {
      const json = await decryptWithDek(ws.encryptedPayload, dek);
      decrypted = JSON.parse(json) as DecryptedWorkspaceContent;
    }

    const isActive = useWorkspaceStore.getState().activeWorkspaceId === ws.id;
    const content = isActive
      ? {
          description: decrypted.description,
          ...captureEditorSnapshot(),
        }
      : decrypted;

    const decryptedWs: WorkspaceSession = {
      ...ws,
      vault: undefined,
      encryptedPayload: undefined,
      description: content.description,
      activeTabId: content.activeTabId,
      tabs: sanitizeTabs(content.tabs),
      tabGroups: content.tabGroups ?? [],
      tabCount: content.tabs.length,
      updatedAt: Date.now(),
      localRevision: (ws.localRevision ?? 0) + 1,
    };

    workspaceKeyring.lock(ws.id, true);
    await useWorkspaceStore.getState().upsertWorkspace(decryptedWs);
    if (isActive) {
      hydrateEditorFromContent(decryptedWs);
    }
  },
};
