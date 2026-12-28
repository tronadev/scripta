import type { FileTab, TabGroup } from "../../../core/types/file.types";
import type { WorkspaceVaultConfig } from "../../../core/types/workspace.types";
import type { VaultEncryptedBlob } from "../../../core/utils/cryptoUtils";

export const WORKSPACE_FOLDER = "workspaces";
export const WORKSPACE_INDEX_PATH = `${WORKSPACE_FOLDER}/index.json`;
export const CANONICAL_FILE_SUFFIX = ".scripta.json";

export function getCanonicalWorkspacePath(workspaceId: string): string {
  return `${WORKSPACE_FOLDER}/${workspaceId}${CANONICAL_FILE_SUFFIX}`;
}

export interface SerializedWorkspaceContent {
  description?: string;
  activeTabId: string | null;
  tabs: FileTab[];
  tabGroups?: TabGroup[];
}

export interface CloudWorkspaceEnvelope {
  schemaVersion: 2;
  workspaceId: string;
  name: string;
  tabCount: number;
  updatedAt: number;
  localRevision: number;
  contentHash: string;
  isEncrypted: boolean;
  vault?: WorkspaceVaultConfig;
  payload: SerializedWorkspaceContent | VaultEncryptedBlob;
}

export interface CloudWorkspaceIndexEntry {
  workspaceId: string;
  name: string;
  path: string;
  tabCount: number;
  updatedAt: number;
  isEncrypted: boolean;
  schemaVersion: 2;
  rev?: string;
  size?: number;
}

export interface CloudWorkspaceIndex {
  schemaVersion: 2;
  updatedAt: number;
  entries: Record<string, CloudWorkspaceIndexEntry>;
}

export function isCloudWorkspaceEnvelope(
  data: unknown,
): data is CloudWorkspaceEnvelope {
  if (typeof data !== "object" || data === null) return false;
  const p = data as Record<string, unknown>;
  return (
    p.schemaVersion === 2 &&
    typeof p.workspaceId === "string" &&
    typeof p.name === "string" &&
    typeof p.isEncrypted === "boolean" &&
    typeof p.payload === "object" &&
    p.payload !== null
  );
}

export function isCloudWorkspaceIndex(
  data: unknown,
): data is CloudWorkspaceIndex {
  if (typeof data !== "object" || data === null) return false;
  const p = data as Record<string, unknown>;
  return (
    p.schemaVersion === 2 &&
    typeof p.entries === "object" &&
    p.entries !== null
  );
}
