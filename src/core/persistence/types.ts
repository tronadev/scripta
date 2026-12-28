import type {
  EditorSettings,
  FileTab,
  RecentFileEntry,
  TabGroup,
} from "../types/file.types";
import type {
  ScriptFolder,
  ScriptFunction,
  ScriptMetadata,
  UserScript,
} from "../../features/scripts/types/script.types";
import type { LegacyScriptFunction } from "../../features/scripts/types/legacy.types";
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
  loadFunctions(): Promise<ScriptFunction[]>;
  saveFunction(fn: ScriptFunction): Promise<void>;
  deleteFunction(id: string): Promise<void>;
  loadLegacyFunctions(): Promise<LegacyScriptFunction[]>;
  loadScripts(): Promise<ScriptMetadata[]>;
  loadUserScripts(): Promise<(UserScript | ScriptMetadata)[]>;
  saveScript(script: ScriptMetadata | UserScript): Promise<void>;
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
