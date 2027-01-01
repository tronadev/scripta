import type { FileTab, TabGroup } from "../../../core/types/file.types";
import { generateUUID } from "../../../core/utils/uuid";
import {
  clearSessionTabs,
  saveSessionTabs,
} from "../../../core/utils/idbStorage";
import {
  markLocalSaveCompleted,
  markLocalSavePending,
} from "./sessionSaveStatus";

export function createInitialTab(
  name = "new 1",
  initialContent = "",
): FileTab {
  return {
    id: generateUUID(),
    name,
    content: initialContent,
    savedContent: initialContent,
    language: "markdown",
    isModified: false,
    encoding: "UTF-8",
    savedEncoding: "UTF-8",
    lineEnding: "LF",
    previewType: "markdown",
    cursorPos: { line: 1, col: 1, selectedChars: 0 },
  };
}

/**
 * Default tabs opened on a brand-new session when no saved tabs exist in IndexedDB.
 * Dynamically imports starter Markdown content to keep it out of the initial critical bundle.
 */
export async function loadInitialTabs(): Promise<FileTab[]> {
  const { WELCOME_MD_CONTENT, SHOWCASE_MD_CONTENT } = await import(
    "../../../core/data/defaultDocuments"
  );
  return [
    createInitialTab("welcome.md", WELCOME_MD_CONTENT),
    createInitialTab("showcase.md", SHOWCASE_MD_CONTENT),
  ];
}

type SessionPersistListener = () => void;
type SessionPersistGuard = () => boolean;
type TabMutationGuard = () => boolean;
const sessionPersistListeners = new Set<SessionPersistListener>();
let sessionPersistGuard: SessionPersistGuard | null = null;
let tabMutationGuard: TabMutationGuard | null = null;

/**
 * Registers a guard that blocks creating or opening tabs while the active
 * workspace is a locked Encrypted Workspace.
 */
export function registerTabMutationGuard(
  guard: TabMutationGuard | null,
): () => void {
  tabMutationGuard = guard;
  return () => {
    if (tabMutationGuard === guard) {
      tabMutationGuard = null;
    }
  };
}

export function canMutateTabs(): boolean {
  return tabMutationGuard ? tabMutationGuard() : true;
}

/**
 * Registers a listener invoked after debounced session persistence completes.
 * Allows application coordinators (e.g. WorkspaceCoordinator) to sync without
 * introducing a circular dependency from tabs to workspace.
 */
export function registerSessionPersistListener(
  listener: SessionPersistListener,
): () => void {
  sessionPersistListeners.add(listener);
  return () => {
    sessionPersistListeners.delete(listener);
  };
}

/**
 * Registers a guard that decides whether plaintext tabs may be persisted to
 * `STORES.SESSION`. Returns `false` for Encrypted Workspaces so sensitive tab
 * contents never leak in plaintext outside the encrypted workspace record.
 */
export function registerSessionPersistGuard(
  guard: SessionPersistGuard | null,
): () => void {
  sessionPersistGuard = guard;
  return () => {
    if (sessionPersistGuard === guard) {
      sessionPersistGuard = null;
    }
  };
}

/**
 * Removes any plaintext tab session from IndexedDB (used when switching to,
 * enabling encryption on, or locking an Encrypted Workspace).
 */
export function clearPlaintextSession(): Promise<void> {
  return clearSessionTabs();
}

let saveSessionTimeout: ReturnType<typeof setTimeout> | null = null;
export function cancelPendingSessionSave(): void {
  if (saveSessionTimeout) {
    clearTimeout(saveSessionTimeout);
    saveSessionTimeout = null;
  }
}

export function debouncedSaveSession(
  tabs: FileTab[],
  activeTabId: string | null,
  tabGroups?: TabGroup[],
): void {
  if (saveSessionTimeout) clearTimeout(saveSessionTimeout);
  markLocalSavePending();
  saveSessionTimeout = setTimeout(() => {
    const canPersistPlaintext = sessionPersistGuard
      ? sessionPersistGuard()
      : true;
    if (canPersistPlaintext) {
      void saveSessionTabs(tabs, activeTabId, tabGroups).then(() => {
        markLocalSaveCompleted();
      });
    } else {
      markLocalSaveCompleted();
    }
    for (const listener of sessionPersistListeners) {
      listener();
    }
  }, 1000);
}

export function readFileAsDataURLHelper(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
