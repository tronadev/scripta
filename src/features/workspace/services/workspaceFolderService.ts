import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import type { WorkspaceSession } from "../../../core/types/workspace.types";
import type {
  FileTab,
  SupportedEncoding,
  SupportedLanguage,
  TabGroup,
} from "../../../core/types/file.types";
import {
  decodeFileBytes,
  encodeText,
  getEncodingDescriptor,
  setRawBuffer,
} from "../../../core/encoding";
import {
  saveFolderHandle,
  loadFolderHandle,
  saveWorkspace,
  deleteFolderHandle,
} from "../../../core/utils/idbStorage";
import { useWorkspaceStore } from "../store/workspaceStore";
import { workspaceKeyring } from "../security/workspaceKeyring";
import { useEditorStore } from "../../tabs/store";
import { workspaceCoordinator } from "../../../app/coordinators/workspaceCoordinator";
import { dialog } from "../../../shared/dialog/dialogStore";
import {
  detectLanguageFromFilename,
  getPreviewTypeForLanguage,
} from "../../../core/utils/fileDetection";
import { generateUUID } from "../../../core/utils/uuid";
import { isFSASupported as checkFSASupported } from "../utils/folderSyncSupport";

/** Filename for the Scripta workspace metadata inside a linked folder */
export const SCRIPTA_METADATA_FILENAME = ".workspace.scripta";

const MAX_ZIP_FILE_COUNT = 200;
const MAX_ZIP_ENTRY_BYTES = 5 * 1024 * 1024; // 5 MB per file
const MAX_ZIP_TOTAL_BYTES = 20 * 1024 * 1024; // 20 MB total extracted

const RAW_ZIP_BINARY_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "bmp",
  "ico",
  "pdf",
  "zip",
  "gz",
  "tar",
  "7z",
  "rar",
  "woff",
  "woff2",
  "ttf",
  "eot",
  "otf",
  "mp3",
  "mp4",
  "wav",
  "ogg",
  "webm",
  "mov",
  "avi",
  "exe",
  "dll",
  "so",
  "dylib",
  "wasm",
]);

function isBinaryRawZipFile(fileName: string): boolean {
  const dotIdx = fileName.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === fileName.length - 1) return false;
  const ext = fileName.slice(dotIdx + 1).toLowerCase();
  return RAW_ZIP_BINARY_EXTENSIONS.has(ext);
}

export interface ZipExportResult {
  exportedCount: number;
  skippedImageCount: number;
}

/**
 * Sanitizes a tab display name so it is always a safe, flat filename inside a ZIP or linked folder.
 */
function sanitizeWorkspaceFileName(rawName: string): string {
  let cleaned = rawName.trim().replace(/[\\/]/g, "_").replace(/\.\.+/g, "_");
  if (!cleaned || cleaned === "." || cleaned === "..") {
    return "untitled.txt";
  }
  if (cleaned.startsWith(".")) {
    cleaned = cleaned.replace(/^\.+/, "") || "untitled.txt";
  }
  if (cleaned === ".DS_Store" || cleaned === "Thumbs.db") {
    return `_${cleaned}`;
  }
  return cleaned;
}

function buildGroupIdRemap(
  rawGroups: unknown,
): { groupIdMap: Map<string, string>; remappedGroups: TabGroup[] } {
  const groupIdMap = new Map<string, string>();
  const remappedGroups: TabGroup[] = [];
  if (!Array.isArray(rawGroups)) {
    return { groupIdMap, remappedGroups };
  }
  for (const item of rawGroups) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Partial<TabGroup>;
    if (
      typeof candidate.id !== "string" ||
      typeof candidate.name !== "string" ||
      typeof candidate.color !== "string"
    ) {
      continue;
    }
    const newId = generateUUID();
    groupIdMap.set(candidate.id, newId);
    remappedGroups.push({
      id: newId,
      name: candidate.name,
      color: candidate.color,
      ...(typeof candidate.collapsed === "boolean"
        ? { collapsed: candidate.collapsed }
        : {}),
    });
  }
  return { groupIdMap, remappedGroups };
}

function pruneUnreferencedGroups(
  groups: TabGroup[],
  tabs: FileTab[],
): TabGroup[] {
  if (groups.length === 0) return [];
  const referenced = new Set<string>();
  for (const tab of tabs) {
    if (tab.groupId) referenced.add(tab.groupId);
  }
  return groups.filter((g) => referenced.has(g.id));
}

/**
 * Returns true if a ZIP entry path is safe to read as a workspace file.
 * Blocks zip-slip traversal (`..`), absolute paths, directories, and OS junk.
 */
function isSafeZipEntryPath(rawPath: string): boolean {
  if (!rawPath || rawPath.endsWith("/")) return false;
  if (rawPath.startsWith("/") || rawPath.startsWith("\\")) return false;
  if (/^[a-zA-Z]:/.test(rawPath)) return false;

  const normalized = rawPath.replace(/\\/g, "/");
  const segments = normalized.split("/");
  if (segments.some((seg) => seg === ".." || seg === "" || seg === ".")) {
    return false;
  }

  const baseName = segments[segments.length - 1];
  if (
    normalized.startsWith("__MACOSX/") ||
    baseName === ".DS_Store" ||
    baseName === "Thumbs.db"
  ) {
    return false;
  }

  return true;
}

/**
 * Parses a ZIP archive into a new WorkspaceSession (with a fresh workspace ID)
 * while enforcing path safety and extraction size limits.
 */
export function buildWorkspaceFromZipBytes(
  zipBytes: Uint8Array,
  zipFileName: string,
): WorkspaceSession {
  const extracted = unzipSync(zipBytes, {
    filter(file) {
      if (!isSafeZipEntryPath(file.name)) return false;
      if (file.originalSize > MAX_ZIP_ENTRY_BYTES) {
        throw new Error(
          `File "${file.name}" exceeds the ${MAX_ZIP_ENTRY_BYTES / (1024 * 1024)} MB per-file import limit.`,
        );
      }
      return true;
    },
  });

  const entryNames = Object.keys(extracted);
  const manifestKey = entryNames.find(
    (name) =>
      name === SCRIPTA_METADATA_FILENAME ||
      name.endsWith(`/${SCRIPTA_METADATA_FILENAME}`),
  );

  let manifest: WorkspaceFolderManifest | null = null;
  if (manifestKey) {
    try {
      const parsed = JSON.parse(
        strFromU8(extracted[manifestKey]),
      ) as Partial<WorkspaceFolderManifest>;
      if (parsed.scripta === true && Array.isArray(parsed.tabs)) {
        manifest = parsed as WorkspaceFolderManifest;
      }
    } catch {
      // Ignore malformed manifest and fall back to scanning archive files.
    }
  }

  const freshTabId = () => generateUUID();
  const baseFolderName =
    zipFileName.replace(/\.zip$/i, "").trim() || "Imported Workspace";
  const manifestPrefix = manifestKey
    ? manifestKey.slice(0, manifestKey.length - SCRIPTA_METADATA_FILENAME.length)
    : "";

  const tabs: FileTab[] = [];
  let activeTabId: string | null = null;
  let totalBytes = 0;
  let restoredGroups: TabGroup[] = [];

  const checkLimits = (bytes: Uint8Array) => {
    if (tabs.length >= MAX_ZIP_FILE_COUNT) {
      throw new Error(
        `Archive exceeds the maximum limit of ${MAX_ZIP_FILE_COUNT} files.`,
      );
    }
    totalBytes += bytes.byteLength;
    if (totalBytes > MAX_ZIP_TOTAL_BYTES) {
      throw new Error(
        `Archive exceeds the ${MAX_ZIP_TOTAL_BYTES / (1024 * 1024)} MB total extracted size limit.`,
      );
    }
  };

  if (manifest) {
    const { groupIdMap, remappedGroups } = buildGroupIdRemap(manifest.tabGroups);
    for (const entry of manifest.tabs) {
      const targetKey = `${manifestPrefix}${entry.file}`;
      const data = extracted[targetKey] ?? extracted[entry.file];
      if (!data) continue;
      checkLimits(data);
      const tabId = freshTabId();
      const decoded = decodeFileBytes(data, entry.encoding);
      setRawBuffer(tabId, decoded.rawBytes);
      const detected = detectLanguageFromFilename(entry.file);
      const language = entry.language ?? detected.language;
      const previewType = entry.language
        ? getPreviewTypeForLanguage(entry.language)
        : detected.previewType;
      const groupId = entry.groupId ? groupIdMap.get(entry.groupId) : undefined;
      tabs.push({
        id: tabId,
        name: entry.file,
        content: decoded.content,
        savedContent: decoded.content,
        language,
        previewType,
        cursorPos: { line: 1, col: 1, selectedChars: 0 },
        encoding: decoded.encoding,
        savedEncoding: decoded.encoding,
        lineEnding: entry.lineEnding ?? decoded.lineEnding,
        isModified: false,
        isPinned: entry.isPinned,
        isLocked: entry.isLocked,
        bookmarks: entry.bookmarks,
        ...(groupId ? { groupId } : {}),
      });
      if (entry.file === manifest.activeTab) {
        activeTabId = tabId;
      }
    }
    restoredGroups = pruneUnreferencedGroups(remappedGroups, tabs);
  } else {
    const fileNames = entryNames
      .filter((name) => {
        const base = name.split("/").pop() ?? name;
        return !base.startsWith(".") && !isBinaryRawZipFile(base);
      })
      .sort((a, b) => a.localeCompare(b));

    for (const name of fileNames) {
      const data = extracted[name];
      checkLimits(data);
      const displayName = name.split("/").pop() || name;
      const tabId = freshTabId();
      const decoded = decodeFileBytes(data);
      setRawBuffer(tabId, decoded.rawBytes);
      const detected = detectLanguageFromFilename(displayName);
      tabs.push({
        id: tabId,
        name: displayName,
        content: decoded.content,
        savedContent: decoded.content,
        language: detected.language,
        previewType: detected.previewType,
        cursorPos: { line: 1, col: 1, selectedChars: 0 },
        encoding: decoded.encoding,
        savedEncoding: decoded.encoding,
        lineEnding: decoded.lineEnding,
        isModified: false,
      });
    }
  }

  if (tabs.length === 0) {
    throw new Error("No importable text files were found in the ZIP archive.");
  }

  const now = Date.now();
  return {
    id: generateUUID(),
    name: manifest?.name || baseFolderName,
    description: manifest?.description,
    createdAt: manifest?.createdAt ?? now,
    updatedAt: now,
    activeTabId: activeTabId ?? tabs[0].id,
    tabs,
    tabGroups: restoredGroups,
    tabCount: tabs.length,
  };
}

/** Metadata written to .workspace.scripta — no tab content, only structural info */
export interface WorkspaceFolderManifest {
  scripta: true;
  version: 1;
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
  activeTab: string | null;
  tabs: WorkspaceTabManifestEntry[];
  tabGroups?: TabGroup[];
}

export interface WorkspaceTabManifestEntry {
  file: string;
  language: SupportedLanguage;
  encoding: string;
  lineEnding: "LF" | "CRLF";
  isPinned?: boolean;
  isLocked?: boolean;
  bookmarks?: number[];
  groupId?: string;
}

export type SaveWorkspaceResult =
  | "saved"
  | "no-folder"
  | "permission-denied"
  | "zip-fallback"
  | "aborted";

/**
 * Resolve a unique filename if there's a collision (two tabs with same name).
 * e.g. "readme.md" → "readme_2.md" → "readme_3.md"
 */
function resolveUniqueName(desiredName: string, usedNames: Set<string>): string {
  if (!usedNames.has(desiredName)) {
    usedNames.add(desiredName);
    return desiredName;
  }
  const dotIdx = desiredName.lastIndexOf(".");
  const base = dotIdx >= 0 ? desiredName.slice(0, dotIdx) : desiredName;
  const ext = dotIdx >= 0 ? desiredName.slice(dotIdx) : "";
  let i = 2;
  while (true) {
    const candidate = `${base}_${i}${ext}`;
    if (!usedNames.has(candidate)) {
      usedNames.add(candidate);
      return candidate;
    }
    i++;
  }
}

/**
 * Build a WorkspaceFolderManifest from a WorkspaceSession, its exportable tabs, and filename map.
 */
function buildManifest(
  workspace: WorkspaceSession,
  exportableTabs: FileTab[],
  tabFileNames: Map<string, string>, // tabId → resolved filename
  encodingOverrides?: Map<string, SupportedEncoding>,
): WorkspaceFolderManifest {
  const activeTab =
    exportableTabs.find((t) => t.id === workspace.activeTabId) ??
    exportableTabs[0];
  const activeTabFileName = activeTab
    ? (tabFileNames.get(activeTab.id) ?? activeTab.name)
    : null;

  const referencedGroups = pruneUnreferencedGroups(
    workspace.tabGroups ?? [],
    exportableTabs,
  );

  return {
    scripta: true,
    version: 1,
    id: workspace.id,
    name: workspace.name,
    description: workspace.description,
    createdAt: workspace.createdAt,
    updatedAt: Date.now(),
    activeTab: activeTabFileName,
    tabs: exportableTabs.map((tab) => ({
      file: tabFileNames.get(tab.id) ?? tab.name,
      language: tab.language,
      encoding: encodingOverrides?.get(tab.id) ?? tab.encoding,
      lineEnding: tab.lineEnding,
      isPinned: tab.isPinned,
      isLocked: tab.isLocked,
      bookmarks: tab.bookmarks,
      ...(tab.groupId ? { groupId: tab.groupId } : {}),
    })),
    ...(referencedGroups.length > 0 ? { tabGroups: referencedGroups } : {}),
  };
}

/**
 * Build tab-to-filename mapping with sanitization and deduplication.
 */
function buildTabFileNames(tabs: FileTab[]): Map<string, string> {
  const usedNames = new Set<string>();
  const map = new Map<string, string>();
  for (const tab of tabs) {
    const safeName = sanitizeWorkspaceFileName(tab.name);
    const resolved = resolveUniqueName(safeName, usedNames);
    map.set(tab.id, resolved);
  }
  return map;
}

/**
 * Pure helper that encodes a workspace's exportable tabs and manifest into ZIP bytes.
 */
export function buildWorkspaceZipBytes(workspace: WorkspaceSession): {
  zipBytes: Uint8Array;
  exportedCount: number;
  skippedImageCount: number;
} {
  const exportableTabs = workspace.tabs.filter((tab) => !tab.imageDataUrl);
  const skippedImageCount = workspace.tabs.length - exportableTabs.length;

  if (exportableTabs.length === 0) {
    throw new Error("No exportable text files found in this workspace.");
  }

  const tabFileNames = buildTabFileNames(exportableTabs);
  const encodingOverrides = new Map<string, SupportedEncoding>();
  const files: Record<string, Uint8Array> = {};

  for (const tab of exportableTabs) {
    const fileName = tabFileNames.get(tab.id) ?? tab.name;
    const desc = getEncodingDescriptor(tab.encoding);
    const effectiveEncoding: SupportedEncoding = desc.canEncode
      ? desc.id
      : "UTF-8";
    encodingOverrides.set(tab.id, effectiveEncoding);
    files[fileName] = encodeText(tab.content, effectiveEncoding).bytes;
  }

  const manifest = buildManifest(
    workspace,
    exportableTabs,
    tabFileNames,
    encodingOverrides,
  );
  files[SCRIPTA_METADATA_FILENAME] = strToU8(JSON.stringify(manifest, null, 2));

  const zipBytes = zipSync(files, { level: 6 });
  return {
    zipBytes,
    exportedCount: exportableTabs.length,
    skippedImageCount,
  };
}

/**
 * Service for managing Workspace ↔ local folder operations.
 * Supports real file-per-tab writing via File System Access API,
 * with fflate ZIP download as fallback for unsupported browsers.
 */
class WorkspaceFolderService {
  /**
   * Checks if the File System Access API (showDirectoryPicker) is available.
   */
  isFSASupported(): boolean {
    return checkFSASupported();
  }

  /**
   * Request readwrite permission for a stored directory handle.
   * Returns true if granted, false if denied.
   */
  async requestFolderPermission(
    handle: FileSystemDirectoryHandle,
  ): Promise<boolean> {
    try {
      const handleWithPerm = handle as FileSystemDirectoryHandle & {
        requestPermission: (options: {
          mode: "read" | "readwrite";
        }) => Promise<PermissionState>;
      };
      const perm = await handleWithPerm.requestPermission({
        mode: "readwrite",
      });
      return perm === "granted";
    } catch {
      return false;
    }
  }

  /**
   * Resolves live tabs from useEditorStore (for the active workspace) or decrypts
   * non-active vault workspaces so exports never lose recent edits or emit empty ZIPs.
   */
  private async resolveExportableWorkspace(
    workspace: WorkspaceSession,
  ): Promise<WorkspaceSession> {
    const isActive =
      useWorkspaceStore.getState().activeWorkspaceId === workspace.id;
    if (isActive) {
      if (workspace.vault && !workspaceKeyring.hasKey(workspace.id)) {
        throw new Error(
          "Workspace is locked. Please unlock it before exporting.",
        );
      }
      useEditorStore.getState().flushCurrentTabContent?.();
      const { tabs, activeTabId, tabGroups } = useEditorStore.getState();
      return {
        ...workspace,
        tabs,
        activeTabId,
        tabGroups,
      };
    }

    if (workspace.vault) {
      const decrypted = await workspaceCoordinator.getDecryptedContent(
        workspace.id,
      );
      return {
        ...workspace,
        description: decrypted.description,
        activeTabId: decrypted.activeTabId,
        tabs: decrypted.tabs,
        tabGroups: decrypted.tabGroups ?? [],
      };
    }

    return workspace;
  }

  /**
   * Open a local folder as a Workspace.
   * - If folder contains .workspace.scripta → import manifest + read listed files.
   * - Otherwise → read all top-level non-hidden files and create a new workspace.
   */
  async openFolderAsWorkspace(): Promise<void> {
    if (!this.isFSASupported()) {
      await dialog.alert({
        title: "Not Supported",
        message:
          "Opening a local folder as a workspace requires a Chromium-based browser (Chrome, Edge) or Safari 15.2+. Firefox does not support the File System Access API.",
        variant: "info",
      });
      return;
    }

    let dirHandle: FileSystemDirectoryHandle;
    try {
      dirHandle = await (
        window as unknown as {
          showDirectoryPicker: (options?: unknown) => Promise<FileSystemDirectoryHandle>;
        }
      ).showDirectoryPicker({
        mode: "readwrite",
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      throw err;
    }

    // Try to read .workspace.scripta
    let manifest: WorkspaceFolderManifest | null = null;
    try {
      const metaHandle = await dirHandle.getFileHandle(SCRIPTA_METADATA_FILENAME);
      const metaFile = await metaHandle.getFile();
      const raw = await metaFile.text();
      const parsed = JSON.parse(raw) as WorkspaceFolderManifest;
      if (parsed.scripta === true) {
        manifest = parsed;
      }
    } catch {
      // No .workspace.scripta or invalid — will scan folder instead
    }

    const freshTabId = () => generateUUID();
    let tabs: FileTab[] = [];
    let activeTabId: string | null = null;
    let workspaceId = generateUUID();
    let workspaceName = dirHandle.name;
    let workspaceDescription: string | undefined;
    let createdAt = Date.now();
    let restoredGroups: TabGroup[] = [];

    if (manifest) {
      // Import from manifest
      workspaceId = manifest.id as `${string}-${string}-${string}-${string}-${string}`;
      workspaceName = manifest.name;
      workspaceDescription = manifest.description;
      createdAt = manifest.createdAt;
      const { groupIdMap, remappedGroups } = buildGroupIdRemap(
        manifest.tabGroups,
      );

      for (const entry of manifest.tabs) {
        try {
          const fileHandle = await dirHandle.getFileHandle(entry.file);
          const file = await fileHandle.getFile();
          const buf = new Uint8Array(await file.arrayBuffer());
          const decoded = decodeFileBytes(buf, entry.encoding);
          const tabId = freshTabId();
          setRawBuffer(tabId, decoded.rawBytes);
          const detected = detectLanguageFromFilename(entry.file);
          const language = entry.language ?? detected.language;
          const previewType = entry.language
            ? getPreviewTypeForLanguage(entry.language)
            : detected.previewType;
          const groupId = entry.groupId
            ? groupIdMap.get(entry.groupId)
            : undefined;
          tabs.push({
            id: tabId,
            name: entry.file,
            content: decoded.content,
            savedContent: decoded.content,
            language,
            previewType,
            cursorPos: { line: 1, col: 1, selectedChars: 0 },
            encoding: decoded.encoding,
            savedEncoding: decoded.encoding,
            lineEnding: entry.lineEnding ?? decoded.lineEnding,
            isModified: false,
            isPinned: entry.isPinned,
            isLocked: entry.isLocked,
            bookmarks: entry.bookmarks,
            ...(groupId ? { groupId } : {}),
            fileHandle,
          });
          if (entry.file === manifest.activeTab) {
            activeTabId = tabId;
          }
        } catch {
          // File listed in manifest but missing on disk — skip silently
        }
      }
      restoredGroups = pruneUnreferencedGroups(remappedGroups, tabs);
      if (tabs.length > 0 && !activeTabId) {
        activeTabId = tabs[0].id;
      }
    } else {
      // Scan top-level files, skip hidden (starts with '.') and directories
      const entries: FileSystemFileHandle[] = [];
      const handleWithEntries = dirHandle as unknown as {
        entries?: () => AsyncIterable<[string, FileSystemHandle]>;
        values?: () => AsyncIterable<FileSystemHandle>;
      };

      if (typeof handleWithEntries.entries === "function") {
        for await (const [name, entry] of handleWithEntries.entries()) {
          if (entry.kind === "file" && !name.startsWith(".")) {
            entries.push(entry as FileSystemFileHandle);
          }
        }
      } else if (typeof handleWithEntries.values === "function") {
        for await (const entry of handleWithEntries.values()) {
          if (entry.kind === "file" && !entry.name.startsWith(".")) {
            entries.push(entry as FileSystemFileHandle);
          }
        }
      }
      // Sort alphabetically
      entries.sort((a, b) => a.name.localeCompare(b.name));

      for (const fileHandle of entries) {
        const file = await fileHandle.getFile();
        const buf = new Uint8Array(await file.arrayBuffer());
        const decoded = decodeFileBytes(buf);
        const tabId = freshTabId();
        setRawBuffer(tabId, decoded.rawBytes);
        const detected = detectLanguageFromFilename(fileHandle.name);
        tabs.push({
          id: tabId,
          name: fileHandle.name,
          content: decoded.content,
          savedContent: decoded.content,
          language: detected.language,
          previewType: detected.previewType,
          cursorPos: { line: 1, col: 1, selectedChars: 0 },
          encoding: decoded.encoding,
          savedEncoding: decoded.encoding,
          lineEnding: decoded.lineEnding,
          isModified: false,
          fileHandle,
        });
      }
      if (tabs.length > 0) {
        activeTabId = tabs[0].id;
      } else {
        // Empty folder — create a blank welcome tab
        const blankId = freshTabId();
        tabs = [
          {
            id: blankId,
            name: "welcome.md",
            content: `# ${dirHandle.name}\n\nStart writing or open files here...`,
            savedContent: `# ${dirHandle.name}\n\nStart writing or open files here...`,
            language: "markdown",
            previewType: "markdown",
            cursorPos: { line: 1, col: 1, selectedChars: 0 },
            encoding: "UTF-8",
            savedEncoding: "UTF-8",
            lineEnding: "LF",
            isModified: false,
          },
        ];
        activeTabId = blankId;
      }
    }

    const workspace: WorkspaceSession = {
      id: workspaceId,
      name: workspaceName,
      description: workspaceDescription,
      createdAt,
      updatedAt: Date.now(),
      activeTabId,
      tabs,
      tabGroups: restoredGroups,
      tabCount: tabs.length,
      folderLinkedAt: Date.now(),
      folderName: dirHandle.name,
    };

    // Persist current workspace before switching away so recent edits aren't lost
    await workspaceCoordinator.saveCurrentWorkspaceState();
    // Apply to store and persist
    await workspaceCoordinator.applyWorkspaceSession(workspace, false);
    await saveFolderHandle(workspaceId, dirHandle);

    // Update folderLinkedAt/folderName in IDB after applyWorkspaceSession
    const updatedWs = { ...workspace, folderLinkedAt: Date.now(), folderName: dirHandle.name };
    await saveWorkspace(updatedWs);
    useWorkspaceStore.setState((state) => ({
      workspaces: state.workspaces.map((w) =>
        w.id === workspaceId ? updatedWs : w,
      ),
    }));
  }

  /**
   * Save all tabs as real files in a chosen folder + write .workspace.scripta.
   * Falls back to ZIP download if File System Access API is unavailable.
   */
  async saveWorkspaceToFolder(workspace: WorkspaceSession): Promise<void> {
    if (!this.isFSASupported()) {
      await this.downloadWorkspaceAsZip(workspace);
      return;
    }

    const resolvedWorkspace = await this.resolveExportableWorkspace(workspace);

    let dirHandle: FileSystemDirectoryHandle;
    try {
      dirHandle = await (
        window as unknown as {
          showDirectoryPicker: (options?: unknown) => Promise<FileSystemDirectoryHandle>;
        }
      ).showDirectoryPicker({
        mode: "readwrite",
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      throw err;
    }

    const encodingOverrides = await this._writeWorkspaceToDir(
      resolvedWorkspace,
      dirHandle,
    );
    const syncedTabs = resolvedWorkspace.tabs.map((tab) => {
      const override = encodingOverrides.get(tab.id);
      if (override && override !== tab.encoding) {
        return { ...tab, encoding: override, savedEncoding: override };
      }
      return tab;
    });

    // Link folder to workspace (never persist plaintext tabs for encrypted vault workspaces)
    await saveFolderHandle(workspace.id, dirHandle);
    const updatedWs: WorkspaceSession = workspace.vault
      ? {
          ...workspace,
          tabs: [],
          folderLinkedAt: Date.now(),
          folderName: dirHandle.name,
          updatedAt: Date.now(),
        }
      : {
          ...resolvedWorkspace,
          tabs: syncedTabs,
          folderLinkedAt: Date.now(),
          folderName: dirHandle.name,
          updatedAt: Date.now(),
        };
    await saveWorkspace(updatedWs);
    useWorkspaceStore.setState((state) => ({
      workspaces: state.workspaces.map((w) =>
        w.id === workspace.id ? updatedWs : w,
      ),
    }));
    if (
      useWorkspaceStore.getState().activeWorkspaceId === workspace.id &&
      encodingOverrides.size > 0
    ) {
      useEditorStore.setState((state) => ({
        tabs: state.tabs.map((tab) => {
          const override = encodingOverrides.get(tab.id);
          if (override && override !== tab.encoding) {
            return { ...tab, encoding: override, savedEncoding: override };
          }
          return tab;
        }),
      }));
    }
  }

  /**
   * Quick-save to linked folder. Returns result code.
   * - 'saved': Successfully written to disk.
   * - 'no-folder': No folder linked — caller should invoke saveWorkspaceToFolder.
   * - 'permission-denied': User denied readwrite permission.
   * - 'zip-fallback': API not supported, ZIP download triggered.
   * - 'aborted': User cancelled.
   */
  async saveWorkspace(workspaceId: string): Promise<SaveWorkspaceResult> {
    if (!this.isFSASupported()) {
      const ws = useWorkspaceStore
        .getState()
        .workspaces.find((w) => w.id === workspaceId);
      if (!ws) return "aborted";
      await this.downloadWorkspaceAsZip(ws);
      return "zip-fallback";
    }

    // Load handle from IDB
    const handle = await loadFolderHandle(workspaceId);
    if (!handle) return "no-folder";

    // Re-verify permission
    const granted = await this.requestFolderPermission(handle);
    if (!granted) return "permission-denied";

    const ws = useWorkspaceStore
      .getState()
      .workspaces.find((w) => w.id === workspaceId);
    if (!ws) return "aborted";

    const fullWs = await this.resolveExportableWorkspace(ws);

    const encodingOverrides = await this._writeWorkspaceToDir(fullWs, handle);
    const syncedTabs = fullWs.tabs.map((tab) => {
      const override = encodingOverrides.get(tab.id);
      if (override && override !== tab.encoding) {
        return { ...tab, encoding: override, savedEncoding: override };
      }
      return tab;
    });

    const updatedWs: WorkspaceSession = ws.vault
      ? {
          ...ws,
          tabs: [],
          updatedAt: Date.now(),
        }
      : {
          ...fullWs,
          tabs: syncedTabs,
          updatedAt: Date.now(),
        };
    await saveWorkspace(updatedWs);
    useWorkspaceStore.setState((state) => ({
      workspaces: state.workspaces.map((w) =>
        w.id === workspaceId ? updatedWs : w,
      ),
    }));
    if (
      useWorkspaceStore.getState().activeWorkspaceId === workspaceId &&
      encodingOverrides.size > 0
    ) {
      useEditorStore.setState((state) => ({
        tabs: state.tabs.map((tab) => {
          const override = encodingOverrides.get(tab.id);
          if (override && override !== tab.encoding) {
            return { ...tab, encoding: override, savedEncoding: override };
          }
          return tab;
        }),
      }));
    }

    return "saved";
  }

  /**
   * Core write routine: write each tab as a file + .workspace.scripta into dirHandle.
   * Returns a map of tab IDs whose persisted encoding fell back to UTF-8.
   */
  private async _writeWorkspaceToDir(
    workspace: WorkspaceSession,
    dirHandle: FileSystemDirectoryHandle,
  ): Promise<Map<string, SupportedEncoding>> {
    const exportableTabs = workspace.tabs.filter((tab) => !tab.imageDataUrl);
    const tabFileNames = buildTabFileNames(exportableTabs);
    const encodingOverrides = new Map<string, SupportedEncoding>();

    // Write each tab's content as a real file using its effective encoding
    for (const tab of exportableTabs) {
      const fileName = tabFileNames.get(tab.id) ?? tab.name;
      const desc = getEncodingDescriptor(tab.encoding);
      const effectiveEncoding: SupportedEncoding = desc.canEncode
        ? desc.id
        : "UTF-8";
      if (effectiveEncoding !== tab.encoding) {
        encodingOverrides.set(tab.id, effectiveEncoding);
      }
      const { bytes } = encodeText(tab.content, effectiveEncoding);

      try {
        const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(new Uint8Array(bytes));
        await writable.close();
      } catch (err) {
        console.warn(`Failed to write file "${fileName}" to folder`, err);
      }
    }

    // Write .workspace.scripta metadata
    const manifest = buildManifest(
      workspace,
      exportableTabs,
      tabFileNames,
      encodingOverrides,
    );
    const metaContent = JSON.stringify(manifest, null, 2);
    try {
      const metaHandle = await dirHandle.getFileHandle(SCRIPTA_METADATA_FILENAME, {
        create: true,
      });
      const writable = await metaHandle.createWritable();
      await writable.write(metaContent);
      await writable.close();
    } catch (err) {
      console.warn("Failed to write .workspace.scripta", err);
    }

    return encodingOverrides;
  }

  /**
   * Fallback for browsers without File System Access API.
   * Packages all exportable tabs + .workspace.scripta as a ZIP and triggers download.
   */
  async downloadWorkspaceAsZip(
    workspace: WorkspaceSession,
  ): Promise<ZipExportResult> {
    const resolvedWorkspace = await this.resolveExportableWorkspace(workspace);
    const { zipBytes, exportedCount, skippedImageCount } =
      buildWorkspaceZipBytes(resolvedWorkspace);

    const blob = new Blob([new Uint8Array(zipBytes)], {
      type: "application/zip",
    });
    const url = URL.createObjectURL(blob);

    const sanitized =
      resolvedWorkspace.name
        .replace(/[^a-zA-Z0-9_\-\s]/g, "")
        .replace(/\s+/g, "_") || "workspace";
    const a = document.createElement("a");
    a.href = url;
    a.download = `${sanitized}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);

    return { exportedCount, skippedImageCount };
  }

  /**
   * Prompt the user to choose a .zip archive and import it as a new workspace.
   * Works across all browsers without requiring the File System Access API.
   */
  async importWorkspaceFromZip(): Promise<WorkspaceSession | null> {
    const file = await new Promise<File | null>((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".zip,application/zip";
      input.style.display = "none";

      let settled = false;
      let focusTimeoutId: ReturnType<typeof setTimeout> | null = null;

      const onWindowFocus = () => {
        focusTimeoutId = setTimeout(() => {
          if (!settled && (!input.files || input.files.length === 0)) {
            finish(null);
          }
        }, 2500);
      };

      const finish = (selected: File | null) => {
        if (settled) return;
        settled = true;
        if (focusTimeoutId !== null) {
          clearTimeout(focusTimeoutId);
          focusTimeoutId = null;
        }
        window.removeEventListener("focus", onWindowFocus);
        input.remove();
        resolve(selected);
      };

      input.addEventListener("change", () => {
        finish(input.files?.[0] ?? null);
      });
      input.addEventListener("cancel", () => finish(null));
      window.addEventListener("focus", onWindowFocus, { once: true });

      document.body.appendChild(input);
      input.click();
    });

    if (!file) return null;

    try {
      const buffer = await file.arrayBuffer();
      const workspace = buildWorkspaceFromZipBytes(
        new Uint8Array(buffer),
        file.name,
      );
      await workspaceCoordinator.saveCurrentWorkspaceState();
      await workspaceCoordinator.applyWorkspaceSession(workspace, false);
      return workspace;
    } catch (err) {
      await dialog.alert({
        title: "ZIP Import Failed",
        message:
          err instanceof Error
            ? err.message
            : "Could not read the selected ZIP archive.",
        variant: "warning",
      });
      return null;
    }
  }

  /**
   * Link an existing workspace to a folder (without writing files immediately).
   * Useful for associating a pre-existing folder that already matches tab names.
   */
  async linkFolderToWorkspace(workspaceId: string): Promise<boolean> {
    if (!this.isFSASupported()) return false;
    let dirHandle: FileSystemDirectoryHandle;
    try {
      dirHandle = await (
        window as unknown as {
          showDirectoryPicker: (options?: unknown) => Promise<FileSystemDirectoryHandle>;
        }
      ).showDirectoryPicker({
        mode: "readwrite",
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return false;
      throw err;
    }

    await saveFolderHandle(workspaceId, dirHandle);

    const updatedWs = useWorkspaceStore
      .getState()
      .workspaces.find((w) => w.id === workspaceId);
    if (updatedWs) {
      const newWs: WorkspaceSession = {
        ...updatedWs,
        folderLinkedAt: Date.now(),
        folderName: dirHandle.name,
        updatedAt: Date.now(),
      };
      await saveWorkspace(newWs);
      useWorkspaceStore.setState((state) => ({
        workspaces: state.workspaces.map((w) => (w.id === workspaceId ? newWs : w)),
      }));
    }
    return true;
  }

  /**
   * Unlink the folder from a workspace.
   */
  async unlinkFolder(workspaceId: string): Promise<void> {
    await deleteFolderHandle(workspaceId);

    const ws = useWorkspaceStore.getState().workspaces.find((w) => w.id === workspaceId);
    if (ws) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { folderLinkedAt, folderName, ...rest } = ws;
      const updatedWs: WorkspaceSession = { ...rest, updatedAt: Date.now() };
      await saveWorkspace(updatedWs);
      useWorkspaceStore.setState((state) => ({
        workspaces: state.workspaces.map((w) => (w.id === workspaceId ? updatedWs : w)),
      }));
    }
  }

  /**
   * Check if the linked folder for a workspace is accessible (has permission).
   * Returns null if no folder linked, false if permission denied, true if ready.
   */
  async checkFolderAccess(workspaceId: string): Promise<boolean | null> {
    const handle = await loadFolderHandle(workspaceId);
    if (!handle) return null;
    try {
      const permissionHandle = handle as FileSystemDirectoryHandle & {
        queryPermission?: (descriptor: {
          mode: "read" | "readwrite";
        }) => Promise<PermissionState>;
      };
      if (typeof permissionHandle.queryPermission !== "function") {
        return true;
      }
      const perm = await permissionHandle.queryPermission({ mode: "readwrite" });
      return perm === "granted";
    } catch {
      return false;
    }
  }
}

export const workspaceFolderService = new WorkspaceFolderService();
