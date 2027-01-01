import type { WorkspaceSession } from "../../../core/types/workspace.types";
import { localSnapshotRepository } from "../../../core/persistence";
import { encryptWithDek } from "../../../core/utils/cryptoUtils";
import { formatDateTime } from "../../../core/utils/dateUtils";
import { generateUUID } from "../../../core/utils/uuid";
import { dialog, type ConfirmResult } from "../../../shared/dialog/dialogStore";
import { useWorkspaceStore } from "../../workspace/store/workspaceStore";
import { workspaceKeyring } from "../../workspace/security/workspaceKeyring";
import { workspaceCoordinator } from "../../../app/coordinators/workspaceCoordinator";
import {
  CloudStorageError,
  isCloudStorageError,
  type CloudStorageAdapter,
} from "../types/storage.types";
import { useSyncRuntimeStore } from "../store/syncRuntimeStore";
import {
  getCanonicalWorkspacePath,
  type SerializedWorkspaceContent,
} from "../engine/envelope";
import {
  extractWorkspaceFromParsed,
  parseCloudPayload,
} from "../engine/payloadMigrator";
import {
  workspaceSyncEngine,
  type ConflictResolution,
  type SyncedWorkspaceFileInfo,
  type UploadWorkspaceResult,
  type WorkspaceConflictResolver,
} from "../engine/workspaceSyncEngine";
import { SyncBroadcastBus, withWorkspaceSyncLock } from "../engine/syncConcurrency";

export type {
  ConflictResolution,
  SyncedWorkspaceFileInfo,
  UploadWorkspaceResult,
  WorkspaceConflictResolver,
};

export interface ConflictComparisonSnapshot {
  remotePath: string;
  fetchedRemoteRev?: string;
  remoteUpdatedAt?: number;
  remoteName: string;
  localContent: SerializedWorkspaceContent;
  remoteContent: SerializedWorkspaceContent;
  baseTabHashes?: Record<string, string>;
}

export interface ResolveWorkspaceConflictParams {
  mergedContent: SerializedWorkspaceContent;
  fetchedRemoteRev?: string;
  signal?: AbortSignal;
}

const syncBus = new SyncBroadcastBus();

const defaultConflictResolver: WorkspaceConflictResolver = async (
  existingWs,
  workspaceData,
) => {
  const localUpdated = formatDateTime(existingWs.updatedAt);
  const localLastSynced = existingWs.lastSyncedAt
    ? formatDateTime(existingWs.lastSyncedAt)
    : "Never";
  const remoteUpdated = formatDateTime(workspaceData.updatedAt);
  const remoteTabsCount = workspaceData.tabCount ?? workspaceData.tabs.length;
  const localTabsCount = existingWs.vault
    ? (existingWs.tabCount ?? existingWs.tabs.length)
    : existingWs.tabs.length;

  const compareMessage = [
    `A workspace "${existingWs.name}" already exists locally on this machine.`,
    "",
    "⚖️ Version Comparison:",
    `• Local Version:`,
    `   - Name: ${existingWs.name}`,
    `   - Tabs: ${localTabsCount} ${localTabsCount === 1 ? "tab" : "tabs"}`,
    `   - Last modified: ${localUpdated}`,
    `   - Last synced: ${localLastSynced}`,
    "",
    `• Cloud Version (Restoring):`,
    `   - Name: ${workspaceData.name}`,
    `   - Tabs: ${remoteTabsCount} ${remoteTabsCount === 1 ? "tab" : "tabs"}`,
    `   - Last modified: ${remoteUpdated}`,
    "",
    "Restoring will save a local safety snapshot before overwriting unless you choose to create a new copy.",
  ].join("\n");

  const confirmResult = (await dialog.confirm({
    title: "Workspace Conflict Detected",
    message: compareMessage,
    confirmText: "Restore & Overwrite",
    cancelText: "Cancel",
    variant: "warning",
    checkbox: {
      label: "Restore as a new copy instead of overwriting",
      defaultChecked: false,
    },
  })) as ConfirmResult;

  if (!confirmResult || !confirmResult.confirmed) {
    return "cancel";
  }
  return confirmResult.checked ? "copy" : "overwrite";
};

/**
 * Thin application facade connecting the pure `WorkspaceSyncEngine` with
 * Scripta's stores, Vault keyring, local safety snapshots, and global dialogs.
 */
export class WorkspaceSyncService {
  async uploadWorkspace(
    adapter: CloudStorageAdapter,
    workspace: WorkspaceSession,
    options: { forceOverwrite?: boolean; forceUpload?: boolean } = {},
    timestamp: number = Date.now(),
  ) {
    const lockOutcome = await withWorkspaceSyncLock(workspace.id, async () => {
      // Always flush editor state if syncing the active workspace
      if (useWorkspaceStore.getState().activeWorkspaceId === workspace.id) {
        await workspaceCoordinator.saveCurrentWorkspaceState();
      }

      const freshWs =
        useWorkspaceStore
          .getState()
          .workspaces.find((w) => w.id === workspace.id) ?? workspace;

      const dek = freshWs.vault
        ? workspaceKeyring.getKey(freshWs.id)
        : undefined;
      const content =
        freshWs.vault && dek
          ? await workspaceCoordinator.getDecryptedContent(freshWs.id)
          : undefined;

      useSyncRuntimeStore.getState().setStatus(freshWs.id, {
        phase: "syncing",
        providerId: adapter.providerId,
      });

      try {
        const result = await workspaceSyncEngine.uploadWorkspace(
          adapter,
          freshWs,
          {
            content,
            dek,
            forceOverwrite: options.forceOverwrite,
            forceUpload: options.forceUpload,
          },
          timestamp,
        );

        await useWorkspaceStore
          .getState()
          .updateWorkspaceSyncMeta(freshWs.id, adapter.providerId, {
            remotePath: result.remotePath,
            baseRemoteRev: result.remoteRev,
            lastSyncedAt: result.syncedAt,
            lastSyncedRevision: result.revisionAtStart,
            lastSyncedHash: result.contentHash,
            lastSyncedTabHashes: result.tabHashes,
            status: "synced",
          });

        useSyncRuntimeStore.getState().setStatus(freshWs.id, {
          phase: "synced",
          providerId: adapter.providerId,
          lastSyncedAt: result.syncedAt,
        });

        syncBus.post({
          type: "SYNC_COMPLETED",
          workspaceId: freshWs.id,
          providerId: adapter.providerId,
          remoteRev: result.remoteRev,
          syncedAt: result.syncedAt,
          revision: result.revisionAtStart,
        });

        return result;
      } catch (err) {
        if (isCloudStorageError(err) && err.code === "CONFLICT") {
          await useWorkspaceStore
            .getState()
            .updateWorkspaceSyncMeta(freshWs.id, adapter.providerId, {
              status: "conflict",
              lastError: err.message,
            });
          useSyncRuntimeStore.getState().setStatus(freshWs.id, {
            phase: "conflict",
            providerId: adapter.providerId,
            lastError: err.message,
          });
          syncBus.post({
            type: "SYNC_CONFLICT",
            workspaceId: freshWs.id,
            providerId: adapter.providerId,
            message: err.message,
          });
        } else {
          useSyncRuntimeStore.getState().setStatus(freshWs.id, {
            phase: "error",
            providerId: adapter.providerId,
            lastError: err instanceof Error ? err.message : String(err),
          });
        }
        throw err;
      }
    });

    if (!lockOutcome.executed || !lockOutcome.result) {
      throw new Error("This workspace is currently syncing in another tab.");
    }

    return lockOutcome.result;
  }

  async listRemoteWorkspaces(
    adapter: CloudStorageAdapter,
    signal?: AbortSignal,
  ): Promise<SyncedWorkspaceFileInfo[]> {
    return workspaceSyncEngine.listRemoteWorkspaces(adapter, signal);
  }

  async restoreWorkspace(
    adapter: CloudStorageAdapter,
    filePath: string,
    options: {
      password?: string;
      recoveryKey?: string;
      resolveConflict?: WorkspaceConflictResolver;
    } = {},
  ): Promise<WorkspaceSession | null> {
    const store = useWorkspaceStore.getState();

    // Pre-match existing workspace so conflict resolver can compare cleanly
    const result = await workspaceSyncEngine.restoreWorkspace(adapter, filePath, {
      password: options.password,
      recoveryKey: options.recoveryKey,
      resolveConflict: options.resolveConflict ?? defaultConflictResolver,
      existingWorkspace: undefined,
      saveLocalSnapshot: async (existingWs, reason) => {
        await localSnapshotRepository.saveSnapshot(
          existingWs.id,
          reason,
          existingWs,
        );
      },
    });

    if (result.status === "cancelled" || !result.workspace) {
      return null;
    }

    const incoming = result.workspace;
    const existingWs = store.workspaces.find(
      (w) =>
        w.id === incoming.id ||
        w.name.trim().toLowerCase() === incoming.name.trim().toLowerCase(),
    );

    if (existingWs) {
      const resolution = await (options.resolveConflict ?? defaultConflictResolver)(
        existingWs,
        incoming,
      );
      if (resolution === "cancel") {
        return null;
      }

      if (resolution === "copy") {
        const copyId = generateUUID();
        if (result.dek && incoming.vault) {
          workspaceKeyring.setKey(copyId, result.dek);
        }
        const copyWorkspace: WorkspaceSession = {
          ...incoming,
          id: copyId,
          name: `${incoming.name} (Cloud Copy)`,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          localRevision: 1,
          syncMetaByProvider: undefined,
          lastSyncedAt: undefined,
          lastSyncedProvider: undefined,
          tabs: incoming.vault
            ? []
            : incoming.tabs.map((t) => ({ ...t, id: generateUUID() })),
        };
        if (!copyWorkspace.vault) {
          copyWorkspace.activeTabId = copyWorkspace.tabs[0]?.id || null;
          copyWorkspace.tabCount = copyWorkspace.tabs.length;
        }
        return workspaceCoordinator.applyWorkspaceSession(copyWorkspace, false);
      }

      // Overwrite: save local safety snapshot first!
      await localSnapshotRepository.saveSnapshot(
        existingWs.id,
        "pre-restore",
        existingWs,
      );

      const sessionToApply: WorkspaceSession = {
        ...incoming,
        id: existingWs.id,
      };
      if (result.dek) {
        workspaceKeyring.setKey(sessionToApply.id, result.dek);
      }
      const applied = await workspaceCoordinator.applyWorkspaceSession(
        sessionToApply,
        false,
      );
      useSyncRuntimeStore.getState().setStatus(applied.id, {
        phase: "synced",
        providerId: adapter.providerId,
        lastSyncedAt: Date.now(),
      });
      syncBus.post({
        type: "WORKSPACE_RESTORED",
        workspaceId: applied.id,
        providerId: adapter.providerId,
      });
      return applied;
    }

    if (result.dek) {
      workspaceKeyring.setKey(incoming.id, result.dek);
    }
    const applied = await workspaceCoordinator.applyWorkspaceSession(
      incoming,
      false,
    );
    useSyncRuntimeStore.getState().setStatus(applied.id, {
      phase: "synced",
      providerId: adapter.providerId,
      lastSyncedAt: Date.now(),
    });
    return applied;
  }

  async deleteRemoteWorkspace(
    adapter: CloudStorageAdapter,
    filePath: string,
    workspaceId?: string,
    signal?: AbortSignal,
  ): Promise<void> {
    await workspaceSyncEngine.deleteRemoteWorkspace(
      adapter,
      filePath,
      workspaceId,
      signal,
    );
  }

  async fetchRemoteWorkspaceForConflict(
    adapter: CloudStorageAdapter,
    workspace: WorkspaceSession,
    remotePath?: string,
    signal?: AbortSignal,
  ): Promise<ConflictComparisonSnapshot> {
    if (useWorkspaceStore.getState().activeWorkspaceId === workspace.id) {
      await workspaceCoordinator.saveCurrentWorkspaceState();
    }

    const freshWs =
      useWorkspaceStore
        .getState()
        .workspaces.find((w) => w.id === workspace.id) ?? workspace;

    const dek = freshWs.vault
      ? workspaceKeyring.getKey(freshWs.id)
      : undefined;
    if (freshWs.vault && !dek) {
      throw new CloudStorageError(
        "VAULT_LOCKED",
        `Workspace "${freshWs.name}" is locked. Unlock it before resolving conflicts.`,
      );
    }

    const localContent = await workspaceCoordinator.getDecryptedContent(
      freshWs.id,
    );
    const meta = freshWs.syncMetaByProvider?.[adapter.providerId];
    const targetPath =
      remotePath ?? meta?.remotePath ?? getCanonicalWorkspacePath(freshWs.id);

    const { content: rawRemote, rev: fetchedRemoteRev, updatedAt } =
      await adapter.readFileWithMeta(targetPath, signal);
    const parsed = parseCloudPayload(rawRemote);
    const extracted = await extractWorkspaceFromParsed(parsed, { dek });

    const remoteContent: SerializedWorkspaceContent =
      extracted.decryptedContent ?? {
        description: extracted.workspace.description,
        activeTabId: extracted.workspace.activeTabId,
        tabs: extracted.workspace.tabs,
        tabGroups: extracted.workspace.tabGroups ?? [],
      };

    return {
      remotePath: targetPath,
      fetchedRemoteRev,
      remoteUpdatedAt: updatedAt ?? extracted.workspace.updatedAt,
      remoteName: extracted.workspace.name,
      localContent,
      remoteContent,
      baseTabHashes: meta?.lastSyncedTabHashes,
    };
  }

  /**
   * Resolves a sync conflict safely: uploads the merged workspace FIRST with
   * CAS (`expectedRevOverride: fetchedRemoteRev`) so a concurrent remote edit
   * leaves local untouched, then saves a local safety snapshot before applying.
   */
  async resolveWorkspaceConflict(
    adapter: CloudStorageAdapter,
    workspace: WorkspaceSession,
    params: ResolveWorkspaceConflictParams,
  ): Promise<UploadWorkspaceResult> {
    const lockOutcome = await withWorkspaceSyncLock(workspace.id, async () => {
      const freshWs =
        useWorkspaceStore
          .getState()
          .workspaces.find((w) => w.id === workspace.id) ?? workspace;

      const dek = freshWs.vault
        ? workspaceKeyring.getKey(freshWs.id)
        : undefined;
      if (freshWs.vault && !dek) {
        throw new CloudStorageError(
          "VAULT_LOCKED",
          `Workspace "${freshWs.name}" is locked. Unlock it before resolving conflicts.`,
        );
      }

      useSyncRuntimeStore.getState().setStatus(freshWs.id, {
        phase: "syncing",
        providerId: adapter.providerId,
      });

      let result: UploadWorkspaceResult;
      try {
        result = await workspaceSyncEngine.uploadWorkspace(adapter, freshWs, {
          content: params.mergedContent,
          dek,
          expectedRevOverride: params.fetchedRemoteRev,
          forceUpload: true,
          signal: params.signal,
        });
      } catch (err) {
        if (isCloudStorageError(err) && err.code === "CONFLICT") {
          useSyncRuntimeStore.getState().setStatus(freshWs.id, {
            phase: "conflict",
            providerId: adapter.providerId,
            lastError: err.message,
          });
          syncBus.post({
            type: "SYNC_CONFLICT",
            workspaceId: freshWs.id,
            providerId: adapter.providerId,
            message: err.message,
          });
        } else {
          useSyncRuntimeStore.getState().setStatus(freshWs.id, {
            phase: "error",
            providerId: adapter.providerId,
            lastError: err instanceof Error ? err.message : String(err),
          });
        }
        throw err;
      }

      // Remote CAS upload succeeded — save safety snapshot before replacing local
      await localSnapshotRepository.saveSnapshot(
        freshWs.id,
        "pre-restore",
        freshWs,
      );

      const nextRevision = (freshWs.localRevision ?? 0) + 1;
      const nextMeta = {
        providerId: adapter.providerId,
        remotePath: result.remotePath,
        baseRemoteRev: result.remoteRev,
        lastSyncedAt: result.syncedAt,
        lastSyncedRevision: nextRevision,
        lastSyncedHash: result.contentHash,
        lastSyncedTabHashes: result.tabHashes,
        status: "synced" as const,
      };

      let resolvedWs: WorkspaceSession;
      if (freshWs.vault && dek) {
        const encryptedPayload = await encryptWithDek(
          JSON.stringify(params.mergedContent),
          dek,
        );
        resolvedWs = {
          ...freshWs,
          updatedAt: result.syncedAt,
          localRevision: nextRevision,
          encryptedPayload,
          tabs: [],
          tabGroups: [],
          activeTabId: null,
          tabCount: params.mergedContent.tabs.length,
          syncMetaByProvider: {
            ...(freshWs.syncMetaByProvider ?? {}),
            [adapter.providerId]: nextMeta,
          },
          lastSyncedAt: result.syncedAt,
          lastSyncedProvider: adapter.providerId,
        };
      } else {
        resolvedWs = {
          ...freshWs,
          updatedAt: result.syncedAt,
          localRevision: nextRevision,
          description: params.mergedContent.description,
          activeTabId: params.mergedContent.activeTabId,
          tabs: params.mergedContent.tabs,
          tabGroups: params.mergedContent.tabGroups ?? [],
          tabCount: params.mergedContent.tabs.length,
          syncMetaByProvider: {
            ...(freshWs.syncMetaByProvider ?? {}),
            [adapter.providerId]: nextMeta,
          },
          lastSyncedAt: result.syncedAt,
          lastSyncedProvider: adapter.providerId,
        };
      }

      await workspaceCoordinator.applyWorkspaceSession(resolvedWs, false);

      useSyncRuntimeStore.getState().setStatus(resolvedWs.id, {
        phase: "synced",
        providerId: adapter.providerId,
        lastSyncedAt: result.syncedAt,
      });

      syncBus.post({
        type: "SYNC_COMPLETED",
        workspaceId: resolvedWs.id,
        providerId: adapter.providerId,
        remoteRev: result.remoteRev,
        syncedAt: result.syncedAt,
        revision: nextRevision,
      });

      return result;
    });

    if (!lockOutcome.executed || !lockOutcome.result) {
      throw new Error("This workspace is currently syncing in another tab.");
    }

    return lockOutcome.result;
  }

  async restoreLocalSnapshot(snapshotId: string, workspaceId: string) {
    const snapshots = await localSnapshotRepository.listSnapshots(workspaceId);
    const target = snapshots.find((s) => s.id === snapshotId);
    if (!target) {
      throw new Error("Local safety snapshot not found.");
    }
    return workspaceCoordinator.applyWorkspaceSession(target.snapshot, false);
  }
}

export const workspaceSyncService = new WorkspaceSyncService();
