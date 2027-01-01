import type {
  EditorSettings,
  FileTab,
  RecentFileEntry,
  TabGroup,
} from "../types/file.types";
import type {
  ScriptFolder,
  UserScript,
} from "../../features/scripts/types/script.types";
import type {
  LegacyScriptFunction,
  LegacyScriptMetadata,
} from "../../features/scripts/types/legacy.types";
import type { WorkspaceSession } from "../types/workspace.types";

export interface SessionRecord {
  tabs: FileTab[];
  activeTabId: string | null;
  tabGroups?: TabGroup[];
}

export interface ISessionRepository {
  save(
    tabs: FileTab[],
    activeTabId: string | null,
    tabGroups?: TabGroup[],
  ): Promise<void>;
  load(): Promise<SessionRecord | null>;
  clear?(): Promise<void>;
}

export interface ISettingsRepository {
  save(settings: EditorSettings): Promise<void>;
  load(): Promise<EditorSettings | null>;
}

export interface IWorkspaceRepository {
  loadAll(): Promise<WorkspaceSession[]>;
  save(ws: WorkspaceSession): Promise<void>;
  delete(id: string): Promise<void>;
  saveActiveId(id: string): Promise<void>;
  loadActiveId(): Promise<string | null>;
}

export interface IScriptRepository {
  loadLegacyFunctions(): Promise<LegacyScriptFunction[]>;
  loadUserScripts(): Promise<(UserScript | LegacyScriptMetadata)[]>;
  saveScript(script: UserScript): Promise<void>;
  saveScriptsBatch(scripts: UserScript[]): Promise<void>;
  deleteScript(id: string): Promise<void>;
  loadFolders(): Promise<ScriptFolder[]>;
  saveFolder(folder: ScriptFolder): Promise<void>;
  saveFoldersBatch(folders: ScriptFolder[]): Promise<void>;
  deleteFolder(id: string): Promise<void>;
}

export interface IRecentFilesRepository {
  load(): Promise<RecentFileEntry[]>;
  save(entries: RecentFileEntry[]): Promise<void>;
  clear(): Promise<void>;
}

export interface ICloudAuthRepository {
  load<T>(key: string): Promise<T | null>;
  save<T>(key: string, data: T): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface IFolderHandleRepository {
  save(workspaceId: string, handle: FileSystemDirectoryHandle): Promise<void>;
  load(workspaceId: string): Promise<FileSystemDirectoryHandle | null>;
  delete(workspaceId: string): Promise<void>;
}

export type LocalSnapshotReason =
  | "pre-restore"
  | "pre-overwrite"
  | "pre-conflict-pull";

export interface LocalWorkspaceSnapshot {
  id: string;
  workspaceId: string;
  workspaceName: string;
  reason: LocalSnapshotReason;
  createdAt: number;
  tabCount: number;
  isEncrypted: boolean;
  /** Sanitized WorkspaceSession (if encrypted, contains encryptedPayload and empty tabs) */
  snapshot: WorkspaceSession;
}

export interface ILocalSnapshotRepository {
  saveSnapshot(
    workspaceId: string,
    reason: LocalSnapshotReason,
    workspace: WorkspaceSession,
    maxPerWorkspace?: number,
  ): Promise<LocalWorkspaceSnapshot>;
  listSnapshots(workspaceId: string): Promise<LocalWorkspaceSnapshot[]>;
  deleteSnapshot(id: string): Promise<void>;
  deleteByWorkspace(workspaceId: string): Promise<void>;
}
