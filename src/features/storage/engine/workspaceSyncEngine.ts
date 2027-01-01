import type {
  WorkspaceProviderSyncMeta,
  WorkspaceSession,
} from "../../../core/types/workspace.types";
import { stripLegacyRawBuffer } from "../../../core/encoding";
import { encryptWithDek, sha256Hex } from "../../../core/utils/cryptoUtils";
import {
  CloudStorageError,
  isCloudStorageError,
  type CloudStorageAdapter,
  type StorageItem,
} from "../types/storage.types";
import {
  getCanonicalWorkspacePath,
  isCloudWorkspaceIndex,
  WORKSPACE_FOLDER,
  WORKSPACE_INDEX_PATH,
  type CloudWorkspaceEnvelope,
  type CloudWorkspaceIndex,
  type CloudWorkspaceIndexEntry,
  type SerializedWorkspaceContent,
} from "./envelope";
import {
  extractWorkspaceFromParsed,
  parseCloudPayload,
  parseRemoteFileInfo,
} from "./payloadMigrator";
import { computeTabSyncHashes } from "./tabConflictAnalyzer";

export interface SyncedWorkspaceFileInfo {
  name: string;
  fileName: string;
  workspaceId: string;
  tabCount?: number;
  path: string;
  rev?: string;
  isEncrypted: boolean;
  schemaVersion: 1 | 2;
  size?: number;
  updatedAt?: number;
}

export interface UploadWorkspaceOptions {
  /** Decrypted content when uploading an unlocked Encrypted Workspace */
  content?: SerializedWorkspaceContent;
  /** Non-extractable DEK from RAM keyring when workspace.vault is set */
  dek?: CryptoKey;
  /** Skip CAS expectedRev check (used when user explicitly chooses Force Push) */
  forceOverwrite?: boolean;
  /** Explicit CAS rev override (e.g. rev fetched when opening Conflict Resolver) */
  expectedRevOverride?: string;
  /** Override skip-when-hash-unchanged optimization */
  forceUpload?: boolean;
  signal?: AbortSignal;
}

export interface UploadWorkspaceResult {
  skippedNoChange: boolean;
  remotePath: string;
  remoteRev: string;
  contentHash: string;
  tabHashes: Record<string, string>;
  syncedAt: number;
  revisionAtStart: number;
  size?: number;
}

export type ConflictResolution = "cancel" | "overwrite" | "copy";

export type WorkspaceConflictResolver = (
  existingWs: WorkspaceSession,
  incomingWs: WorkspaceSession,
) => Promise<ConflictResolution>;

export interface RestoreWorkspaceOptions {
  password?: string;
  recoveryKey?: string;
  dek?: CryptoKey;
  existingWorkspace?: WorkspaceSession;
  resolveConflict?: WorkspaceConflictResolver;
  saveLocalSnapshot?: (
    existingWs: WorkspaceSession,
    reason: "pre-restore" | "pre-overwrite",
  ) => Promise<void>;
  signal?: AbortSignal;
}

export interface RestoreWorkspaceResult {
  status: "restored" | "cancelled";
  workspace?: WorkspaceSession;
  isNewCopy?: boolean;
  dek?: CryptoKey;
  remoteRev?: string;
  contentHash?: string;
  tabHashes?: Record<string, string>;
  schemaVersion?: 1 | 2;
}

export type ComputedSyncBadgeState =
  | "not-connected"
  | "new"
  | "synced"
  | "modified"
  | "remote-ahead"
  | "conflict";

export interface ComputedSyncStatus {
  state: ComputedSyncBadgeState;
  label: string;
  description: string;
}

function sanitizeTabs(tabs: WorkspaceSession["tabs"]) {
  return tabs.map((tab) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { fileHandle, ...rest } = stripLegacyRawBuffer(tab);
    return rest;
  });
}

/**
 * Pure, dependency-injected Cloud Workspace Sync Engine.
 * Zero coupling to Zustand stores, IndexedDB singletons, or UI dialogs.
 *
 * Guarantees:
 * - Fixed canonical path (`workspaces/{id}.scripta.json`) for native CAS & history
 * - Write-before-delete: never deletes legacy files until new write succeeds
 * - `revisionAtStart` snapshot semantics so edits during upload stay dirty
 * - SHA-256 contentHash deduplication to avoid unnecessary API calls
 */
export class WorkspaceSyncEngine {
  async uploadWorkspace(
    adapter: CloudStorageAdapter,
    workspace: WorkspaceSession,
    options: UploadWorkspaceOptions = {},
    timestamp: number = Date.now(),
  ): Promise<UploadWorkspaceResult> {
    const isEncrypted = Boolean(workspace.vault);
    if (isEncrypted && !options.dek) {
      throw new CloudStorageError(
        "VAULT_LOCKED",
        `Workspace "${workspace.name}" is locked. Unlock it before syncing.`,
      );
    }

    const revisionAtStart = workspace.localRevision ?? 0;
    const rawContent: SerializedWorkspaceContent = options.content
      ? {
          description: options.content.description,
          activeTabId: options.content.activeTabId,
          tabs: sanitizeTabs(options.content.tabs),
          tabGroups: options.content.tabGroups ?? [],
        }
      : {
          description: workspace.description,
          activeTabId: workspace.activeTabId,
          tabs: sanitizeTabs(workspace.tabs),
          tabGroups: workspace.tabGroups ?? [],
        };

    const serializedContent = JSON.stringify(rawContent);
    const [contentHash, tabHashes] = await Promise.all([
      sha256Hex(
        JSON.stringify({
          name: workspace.name,
          content: rawContent,
          vault: workspace.vault
            ? {
                salt: workspace.vault.salt,
                wrappedDek: workspace.vault.wrappedDek,
                wrappedDekIv: workspace.vault.wrappedDekIv,
              }
            : null,
        }),
      ),
      computeTabSyncHashes(rawContent.tabs),
    ]);

    const canonicalPath = getCanonicalWorkspacePath(workspace.id);
    const existingMeta = workspace.syncMetaByProvider?.[adapter.providerId];

    // Skip network write when contentHash matches the last synced state
    if (
      !options.forceUpload &&
      !options.forceOverwrite &&
      existingMeta?.baseRemoteRev &&
      existingMeta.lastSyncedHash === contentHash
    ) {
      return {
        skippedNoChange: true,
        remotePath: canonicalPath,
        remoteRev: existingMeta.baseRemoteRev,
        contentHash,
        tabHashes,
        syncedAt: existingMeta.lastSyncedAt,
        revisionAtStart,
      };
    }

    const envelopePayload = isEncrypted
      ? await encryptWithDek(serializedContent, options.dek!)
      : rawContent;

    const envelope: CloudWorkspaceEnvelope = {
      schemaVersion: 2,
      workspaceId: workspace.id,
      name: workspace.name,
      tabCount: rawContent.tabs.length,
      updatedAt: timestamp,
      localRevision: revisionAtStart,
      contentHash,
      isEncrypted,
      ...(isEncrypted && workspace.vault ? { vault: workspace.vault } : {}),
      payload: envelopePayload,
    };

    // 1. WRITE FIRST (atomic CAS when we already know baseRemoteRev or explicit override)
    const expectedRev = options.forceOverwrite
      ? undefined
      : (options.expectedRevOverride ?? existingMeta?.baseRemoteRev);

    const writeResult = await adapter.writeFile(
      canonicalPath,
      JSON.stringify(envelope, null, 2),
      { expectedRev, signal: options.signal },
    );

    // 2. Best-effort update of lightweight remote index (after successful write!)
    await this.updateRemoteIndexEntry(
      adapter,
      {
        workspaceId: workspace.id,
        name: workspace.name,
        path: canonicalPath,
        tabCount: rawContent.tabs.length,
        updatedAt: timestamp,
        isEncrypted,
        schemaVersion: 2,
        rev: writeResult.rev,
        size: writeResult.size,
      },
      options.signal,
    ).catch(() => {});

    // 3. Best-effort cleanup of legacy filename versions ONLY AFTER new write succeeded
    await this.cleanupLegacyFiles(
      adapter,
      workspace.id,
      canonicalPath,
      options.signal,
    ).catch(() => {});

    return {
      skippedNoChange: false,
      remotePath: canonicalPath,
      remoteRev: writeResult.rev,
      contentHash,
      tabHashes,
      syncedAt: timestamp,
      revisionAtStart,
      size: writeResult.size,
    };
  }

  private async readRemoteIndex(
    adapter: CloudStorageAdapter,
    signal?: AbortSignal,
  ): Promise<{ index: CloudWorkspaceIndex; rev?: string } | null> {
    try {
      const { content, rev } = await adapter.readFileWithMeta(
        WORKSPACE_INDEX_PATH,
        signal,
      );
      const parsed = JSON.parse(content) as unknown;
      if (isCloudWorkspaceIndex(parsed)) {
        return { index: parsed, rev };
      }
      return null;
    } catch (err) {
      if (isCloudStorageError(err) && err.code === "NOT_FOUND") {
        return null;
      }
      throw err;
    }
  }

  private async updateRemoteIndexEntry(
    adapter: CloudStorageAdapter,
    entry: CloudWorkspaceIndexEntry,
    signal?: AbortSignal,
  ): Promise<void> {
    const existing = await this.readRemoteIndex(adapter, signal).catch(
      () => null,
    );
    const nextIndex: CloudWorkspaceIndex = {
      schemaVersion: 2,
      updatedAt: Date.now(),
      entries: {
        ...(existing?.index.entries ?? {}),
        [entry.workspaceId]: entry,
      },
    };
    await adapter.writeFile(
      WORKSPACE_INDEX_PATH,
      JSON.stringify(nextIndex, null, 2),
      { expectedRev: existing?.rev, signal },
    );
  }

  private async removeRemoteIndexEntry(
    adapter: CloudStorageAdapter,
    workspaceId: string,
    signal?: AbortSignal,
  ): Promise<void> {
    const existing = await this.readRemoteIndex(adapter, signal).catch(
      () => null,
    );
    if (!existing || !existing.index.entries[workspaceId]) return;
    const nextEntries = { ...existing.index.entries };
    delete nextEntries[workspaceId];
    const nextIndex: CloudWorkspaceIndex = {
      schemaVersion: 2,
      updatedAt: Date.now(),
      entries: nextEntries,
    };
    await adapter.writeFile(
      WORKSPACE_INDEX_PATH,
      JSON.stringify(nextIndex, null, 2),
      { expectedRev: existing.rev, signal },
    );
  }

  private async cleanupLegacyFiles(
    adapter: CloudStorageAdapter,
    workspaceId: string,
    canonicalPath: string,
    signal?: AbortSignal,
  ): Promise<void> {
    const items = await adapter.listFiles(WORKSPACE_FOLDER, signal);
    for (const item of items) {
      if (
        item.type !== "file" ||
        item.path === canonicalPath ||
        item.path === WORKSPACE_INDEX_PATH
      ) {
        continue;
      }
      const parsed = parseRemoteFileInfo(item.name);
      // Strict workspaceId equality instead of fragile substring matching
      if (!parsed.isCanonicalV2 && parsed.workspaceId === workspaceId) {
        await adapter.deleteFile(item.path, { signal }).catch(() => {});
      }
    }
  }

  async listRemoteWorkspaces(
    adapter: CloudStorageAdapter,
    signal?: AbortSignal,
  ): Promise<SyncedWorkspaceFileInfo[]> {
    const [items, indexResult] = await Promise.all([
      adapter.listFiles(WORKSPACE_FOLDER, signal),
      this.readRemoteIndex(adapter, signal).catch(() => null),
    ]);

    const indexEntries = indexResult?.index.entries ?? {};
    const results: SyncedWorkspaceFileInfo[] = [];

    for (const item of items) {
      if (
        item.type !== "file" ||
        item.path === WORKSPACE_INDEX_PATH ||
        (!item.name.endsWith(".json") && !item.name.endsWith(".enc"))
      ) {
        continue;
      }

      const parsed = parseRemoteFileInfo(item.name);
      const indexed = indexEntries[parsed.workspaceId];

      if (parsed.isCanonicalV2) {
        results.push({
          name: indexed?.name ?? parsed.displayName,
          fileName: item.name,
          workspaceId: parsed.workspaceId,
          tabCount: indexed?.tabCount,
          path: item.path,
          rev: item.rev ?? indexed?.rev,
          isEncrypted: indexed?.isEncrypted ?? false,
          schemaVersion: 2,
          size: item.size ?? indexed?.size,
          updatedAt: indexed?.updatedAt ?? item.updatedAt,
        });
      } else {
        results.push({
          name: parsed.displayName,
          fileName: item.name,
          workspaceId: parsed.workspaceId,
          tabCount: parsed.tabCount,
          path: item.path,
          rev: item.rev,
          isEncrypted: item.name.endsWith(".enc"),
          schemaVersion: 1,
          size: item.size,
          updatedAt: parsed.updatedAt ?? item.updatedAt,
        });
      }
    }

    return results.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  }

  async restoreWorkspace(
    adapter: CloudStorageAdapter,
    filePath: string,
    options: RestoreWorkspaceOptions = {},
  ): Promise<RestoreWorkspaceResult> {
    const { content: rawContent, rev: remoteRev } =
      await adapter.readFileWithMeta(filePath, options.signal);

    const parsed = parseCloudPayload(rawContent);
    const extracted = await extractWorkspaceFromParsed(parsed, {
      password: options.password,
      recoveryKey: options.recoveryKey,
      dek: options.dek,
    });

    const incoming = extracted.workspace;
    const tabHashes = await computeTabSyncHashes(
      extracted.decryptedContent?.tabs ?? incoming.tabs,
    );
    const syncTime = Date.now();
    const nextMeta: WorkspaceProviderSyncMeta = {
      providerId: adapter.providerId,
      remotePath:
        extracted.schemaVersion === 2
          ? getCanonicalWorkspacePath(incoming.id)
          : filePath,
      baseRemoteRev: remoteRev,
      lastSyncedAt: syncTime,
      lastSyncedRevision: incoming.localRevision ?? 1,
      lastSyncedHash: extracted.contentHash,
      lastSyncedTabHashes: tabHashes,
      status: "synced",
    };

    const existing = options.existingWorkspace;
    if (existing && options.resolveConflict) {
      const resolution = await options.resolveConflict(existing, incoming);
      if (resolution === "cancel") {
        return { status: "cancelled" };
      }
      if (resolution === "copy") {
        return {
          status: "restored",
          workspace: incoming,
          isNewCopy: true,
          dek: extracted.dek,
          remoteRev,
          contentHash: extracted.contentHash,
          tabHashes,
          schemaVersion: extracted.schemaVersion,
        };
      }
      await options.saveLocalSnapshot?.(existing, "pre-restore");
      return {
        status: "restored",
        workspace: {
          ...incoming,
          id: existing.id,
          syncMetaByProvider: {
            ...(existing.syncMetaByProvider ?? {}),
            [adapter.providerId]: {
              ...nextMeta,
              remotePath: getCanonicalWorkspacePath(existing.id),
            },
          },
          lastSyncedAt: syncTime,
          lastSyncedProvider: adapter.providerId,
        },
        isNewCopy: false,
        dek: extracted.dek,
        remoteRev,
        contentHash: extracted.contentHash,
        tabHashes,
        schemaVersion: extracted.schemaVersion,
      };
    }

    return {
      status: "restored",
      workspace: {
        ...incoming,
        syncMetaByProvider: {
          ...(incoming.syncMetaByProvider ?? {}),
          [adapter.providerId]: nextMeta,
        },
        lastSyncedAt: syncTime,
        lastSyncedProvider: adapter.providerId,
      },
      isNewCopy: false,
      dek: extracted.dek,
      remoteRev,
      contentHash: extracted.contentHash,
      tabHashes,
      schemaVersion: extracted.schemaVersion,
    };
  }

  async deleteRemoteWorkspace(
    adapter: CloudStorageAdapter,
    filePath: string,
    workspaceId?: string,
    signal?: AbortSignal,
  ): Promise<void> {
    await adapter.deleteFile(filePath, { signal });
    const id =
      workspaceId ??
      parseRemoteFileInfo(filePath.split("/").pop() || "").workspaceId;
    if (id) {
      await this.removeRemoteIndexEntry(adapter, id, signal).catch(() => {});
    }
  }

  computeWorkspaceSyncState(
    workspace: WorkspaceSession | undefined,
    providerId: string,
    isConnected: boolean,
    remoteItem?: SyncedWorkspaceFileInfo | StorageItem,
  ): ComputedSyncStatus {
    if (!isConnected) {
      return {
        state: "not-connected",
        label: "Not Connected",
        description: "Connect this provider to enable cloud synchronization.",
      };
    }
    if (!workspace) {
      return {
        state: "new",
        label: "Ready",
        description: "No workspace loaded.",
      };
    }

    const meta = workspace.syncMetaByProvider?.[providerId];
    if (meta?.status === "conflict") {
      return {
        state: "conflict",
        label: "Conflict",
        description:
          "Both local and cloud changed. Auto-sync is paused until you resolve this conflict.",
      };
    }

    if (!remoteItem && !meta) {
      return {
        state: "new",
        label: "New",
        description:
          "This workspace has never been uploaded to this cloud account.",
      };
    }

    const remoteRev = remoteItem?.rev;
    const remoteChanged =
      Boolean(remoteRev && meta?.baseRemoteRev && remoteRev !== meta.baseRemoteRev);
    const localChanged = meta
      ? (workspace.localRevision ?? 0) > meta.lastSyncedRevision
      : workspace.updatedAt > (remoteItem?.updatedAt ?? 0);

    if (remoteChanged && localChanged) {
      return {
        state: "conflict",
        label: "Conflict",
        description:
          "Both local and remote versions have changed since the last sync.",
      };
    }

    if (remoteChanged) {
      return {
        state: "remote-ahead",
        label: "Cloud Updated",
        description: "A newer version is available on this cloud provider.",
      };
    }

    if (localChanged) {
      return {
        state: "modified",
        label: "Modified",
        description: "Workspace has local edits since the last cloud sync.",
      };
    }

    return {
      state: "synced",
      label: "Synced",
      description: "Local workspace is completely in sync with cloud storage.",
    };
  }
}

export const workspaceSyncEngine = new WorkspaceSyncEngine();
