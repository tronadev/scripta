import { APP_VERSION } from "../../../core/constants/app";
import { useEditorStore } from "../../tabs/store";
import { compareSemver } from "./updateService";

export const WHATS_NEW_TAB_NAME = "WHATS_NEW.md";
export const LAST_SEEN_VERSION_KEY = "scripta-last-seen-version";
export const PENDING_WHATS_NEW_KEY = "scripta-whats-new-pending";
export const WHATS_NEW_DATA_URL = "/data/WHATS_NEW.md";

/**
 * Fetches the generated release notes for the current version.
 */
export async function fetchWhatsNewContent(): Promise<string> {
  const response = await fetch(
    `${WHATS_NEW_DATA_URL}?v=${encodeURIComponent(APP_VERSION)}`,
  );
  if (!response.ok) {
    throw new Error(`Failed to load ${WHATS_NEW_TAB_NAME} (${response.status})`);
  }
  return response.text();
}

/**
 * Moves a tab to the first unpinned slot so it appears first without breaking
 * the tab bar's pinned-before-unpinned invariant.
 */
function moveTabToFirstUnpinnedSlot(tabId: string): void {
  const { tabs, reorderTabs } = useEditorStore.getState();
  const currentIdx = tabs.findIndex((t) => t.id === tabId);
  const firstUnpinnedIdx = tabs.findIndex((t) => !t.isPinned);
  if (
    currentIdx !== -1 &&
    firstUnpinnedIdx !== -1 &&
    currentIdx > firstUnpinnedIdx
  ) {
    reorderTabs(currentIdx, firstUnpinnedIdx);
  }
}

export function getLastSeenVersion(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(LAST_SEEN_VERSION_KEY);
  } catch {
    return null;
  }
}

export function setLastSeenVersion(version: string = APP_VERSION): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_SEEN_VERSION_KEY, version);
  } catch {
    // Ignore storage quota/privacy mode failures
  }
}

export function getPendingWhatsNewVersion(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(PENDING_WHATS_NEW_KEY);
  } catch {
    return null;
  }
}

export function setPendingWhatsNewVersion(version: string = APP_VERSION): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PENDING_WHATS_NEW_KEY, version);
  } catch {
    // Ignore storage quota/privacy mode failures
  }
}

export function clearPendingWhatsNewVersion(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PENDING_WHATS_NEW_KEY);
  } catch {
    // Ignore storage quota/privacy mode failures
  }
}

function markWhatsNewShown(): void {
  clearPendingWhatsNewVersion();
  setLastSeenVersion(APP_VERSION);
}

export interface OpenWhatsNewOptions {
  /** Place the tab at the first unpinned position (used after an app update). */
  asFirstTab?: boolean;
}

/**
 * Opens `WHATS_NEW.md` as a read-only (`isLocked`) Markdown tab, reusing an
 * existing tab if already open. Returns `false` if fetching failed or the
 * active workspace blocked tab creation (e.g. locked vault).
 */
export async function openWhatsNewTab(
  options: OpenWhatsNewOptions = {},
): Promise<boolean> {
  const { asFirstTab = false } = options;
  const existing = useEditorStore
    .getState()
    .tabs.find((t) => t.name === WHATS_NEW_TAB_NAME);

  if (existing) {
    if (asFirstTab) {
      moveTabToFirstUnpinnedSlot(existing.id);
    }
    useEditorStore.getState().setActiveTab(existing.id);
    markWhatsNewShown();
    return true;
  }

  let content: string;
  try {
    content = await fetchWhatsNewContent();
  } catch (err) {
    console.warn("[whatsNewService] Could not fetch release notes:", err);
    return false;
  }

  const beforeIds = new Set(useEditorStore.getState().tabs.map((t) => t.id));
  useEditorStore.getState().createTab(WHATS_NEW_TAB_NAME, content, "markdown");

  const created = useEditorStore
    .getState()
    .tabs.find((t) => !beforeIds.has(t.id) && t.name === WHATS_NEW_TAB_NAME);

  if (!created) {
    return false;
  }

  if (!created.isLocked) {
    useEditorStore.getState().toggleLockTab(created.id);
  }

  if (asFirstTab) {
    moveTabToFirstUnpinnedSlot(created.id);
  }
  useEditorStore.getState().setActiveTab(created.id);
  markWhatsNewShown();
  return true;
}

/**
 * Opens `WHATS_NEW.md` if the pending-after-update flag is currently set.
 */
export async function flushPendingWhatsNew(): Promise<boolean> {
  if (!getPendingWhatsNewVersion()) {
    return false;
  }
  return openWhatsNewTab({ asFirstTab: true });
}

/**
 * On startup:
 * - Brand-new sessions record the current version and keep `welcome.md` focused.
 * - Returning users whose version advanced (or who upgraded from before this key existed)
 *   turn on `PENDING_WHATS_NEW_KEY` and try to open `WHATS_NEW.md` as the first unpinned
 *   read-only tab. The flag stays on until `WHATS_NEW.md` is actually shown.
 */
export async function syncWhatsNewOnLaunch(options: {
  isFreshSession: boolean;
}): Promise<boolean> {
  if (options.isFreshSession) {
    clearPendingWhatsNewVersion();
    setLastSeenVersion(APP_VERSION);
    return false;
  }

  const lastSeen = getLastSeenVersion();
  const isUpgrade =
    lastSeen === null || compareSemver(APP_VERSION, lastSeen) > 0;

  if (isUpgrade) {
    setPendingWhatsNewVersion(APP_VERSION);
  }

  if (!getPendingWhatsNewVersion()) {
    return false;
  }

  return openWhatsNewTab({ asFirstTab: true });
}
