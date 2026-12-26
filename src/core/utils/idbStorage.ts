/**
 * Backward-compatible facade over domain-specific persistence repositories
 * located in `src/core/persistence/`.
 */
import type {
  EditorSettings,
  FileTab,
  RecentFileEntry,
  TabGroup,
} from "../types/file.types";
import type {
  ScriptFunction,
  ScriptMetadata,
} from "../../features/scripts/types/script.types";
import type { WorkspaceSession } from "../types/workspace.types";
import {
  sessionRepository,
  settingsRepository,
  workspaceRepository,
  scriptRepository,
  recentFilesRepository,
  cloudAuthRepository,
  folderHandleRepository,
  type SessionRecord,
} from "../persistence";

export function saveSessionTabs(
  tabs: FileTab[],
  activeTabId: string | null,
  tabGroups?: TabGroup[],
): Promise<void> {
  return sessionRepository.save(tabs, activeTabId, tabGroups);
}

export function loadSessionTabs(): Promise<SessionRecord | null> {
  return sessionRepository.load();
}

export function saveSettings(settings: EditorSettings): Promise<void> {
  return settingsRepository.save(settings);
}

export function loadSettings(): Promise<EditorSettings | null> {
  return settingsRepository.load();
}

export function loadScriptFunctions(): Promise<ScriptFunction[]> {
  return scriptRepository.loadFunctions();
}

export function saveScriptFunction(fn: ScriptFunction): Promise<void> {
  return scriptRepository.saveFunction(fn);
}

export function deleteScriptFunction(id: string): Promise<void> {
  return scriptRepository.deleteFunction(id);
}

export function loadScripts(): Promise<ScriptMetadata[]> {
  return scriptRepository.loadScripts();
}

export function saveScript(script: ScriptMetadata): Promise<void> {
  return scriptRepository.saveScript(script);
}

export function deleteScript(id: string): Promise<void> {
  return scriptRepository.deleteScript(id);
}

export function loadWorkspaces(): Promise<WorkspaceSession[]> {
  return workspaceRepository.loadAll();
}

export function saveWorkspace(ws: WorkspaceSession): Promise<void> {
  return workspaceRepository.save(ws);
}

export function deleteWorkspace(id: string): Promise<void> {
  return workspaceRepository.delete(id);
}

export function saveActiveWorkspaceId(id: string): Promise<void> {
  return workspaceRepository.saveActiveId(id);
}

export function loadActiveWorkspaceId(): Promise<string | null> {
  return workspaceRepository.loadActiveId();
}

export function loadRecentFiles(): Promise<RecentFileEntry[]> {
  return recentFilesRepository.load();
}

export function saveRecentFiles(entries: RecentFileEntry[]): Promise<void> {
  return recentFilesRepository.save(entries);
}

export function clearRecentFilesStorage(): Promise<void> {
  return recentFilesRepository.clear();
}

export function loadCloudAuth<T>(key: string): Promise<T | null> {
  return cloudAuthRepository.load<T>(key);
}

export function saveCloudAuth<T>(key: string, data: T): Promise<void> {
  return cloudAuthRepository.save(key, data);
}

export function deleteCloudAuth(key: string): Promise<void> {
  return cloudAuthRepository.delete(key);
}

export function saveFolderHandle(
  workspaceId: string,
  handle: FileSystemDirectoryHandle,
): Promise<void> {
  return folderHandleRepository.save(workspaceId, handle);
}

export function loadFolderHandle(
  workspaceId: string,
): Promise<FileSystemDirectoryHandle | null> {
  return folderHandleRepository.load(workspaceId);
}

export function deleteFolderHandle(workspaceId: string): Promise<void> {
  return folderHandleRepository.delete(workspaceId);
}
