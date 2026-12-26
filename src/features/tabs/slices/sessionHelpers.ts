import type { FileTab, TabGroup } from "../../../core/types/file.types";
import { WELCOME_MD_CONTENT } from "../../../core/data/defaultDocuments";
import { saveSessionTabs } from "../../../core/utils/idbStorage";

export function createInitialTab(name = "welcome.md"): FileTab {
  const initialContent = name === "welcome.md" ? WELCOME_MD_CONTENT : "";

  return {
    id: crypto.randomUUID(),
    name,
    content: initialContent,
    savedContent: initialContent,
    language: "markdown",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
    previewType: "markdown",
    cursorPos: { line: 1, col: 1, selectedChars: 0 },
  };
}

type SessionPersistListener = () => void;
const sessionPersistListeners = new Set<SessionPersistListener>();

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
  saveSessionTimeout = setTimeout(() => {
    void saveSessionTabs(tabs, activeTabId, tabGroups);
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
