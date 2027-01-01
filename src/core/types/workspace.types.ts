import type { FileTab, TabGroup } from "./file.types";
import type { VaultEncryptedBlob, VaultKeyConfig } from "../utils/cryptoUtils";

export type WorkspaceSyncStatusState =
  | "idle"
  | "synced"
  | "local-ahead"
  | "remote-ahead"
  | "conflict"
  | "error";

export interface WorkspaceProviderSyncMeta {
  providerId: string;
  remotePath: string;
  /** Provider-specific revision identifier (Dropbox `rev` or GitHub blob `sha`) */
  baseRemoteRev?: string;
  lastSyncedAt: number;
  lastSyncedRevision: number;
  lastSyncedHash?: string;
  /** Per-tab SHA-256 hashes at last sync for exact 3-way conflict detection */
  lastSyncedTabHashes?: Record<string, string>;
  status?: WorkspaceSyncStatusState;
  lastError?: string;
}

export interface WorkspaceVaultConfig extends VaultKeyConfig {
  /** Idle auto-lock duration in minutes; 0 = only lock on tab close / manual lock */
  autoLockMinutes?: number;
}

export interface WorkspaceSession {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
  /** Monotonically incremented on every local content/metadata mutation */
  localRevision?: number;
  /** Legacy fields kept optional for backward-compatible UI/migration */
  lastSyncedAt?: number;
  lastSyncedProvider?: string;
  /** Per-provider sync & optimistic-concurrency metadata */
  syncMetaByProvider?: Record<string, WorkspaceProviderSyncMeta>;
  /** Vault encryption metadata (present when Encrypted Workspace is enabled) */
  vault?: WorkspaceVaultConfig;
  /** Encrypted tabs/description/tabGroups payload stored at rest in IndexedDB */
  encryptedPayload?: VaultEncryptedBlob;
  /** Cached tab count so locked workspaces & lists display accurate counts without decrypting */
  tabCount?: number;
  activeTabId: string | null;
  tabs: FileTab[];
  tabGroups?: TabGroup[];
  /** Timestamp when a local folder was linked to this workspace */
  folderLinkedAt?: number;
  /** Display name of the linked folder (handle stored separately in IDB) */
  folderName?: string;
}
