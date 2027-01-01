import type { FileTab, TabGroup } from "../../../core/types/file.types";
import { stripLegacyRawBuffer } from "../../../core/encoding";
import { sha256Hex } from "../../../core/utils/cryptoUtils";
import { generateUUID } from "../../../core/utils/uuid";
import type { SerializedWorkspaceContent } from "./envelope";

export type TabConflictKind =
  | "unchanged"
  | "both-modified"
  | "local-modified"
  | "remote-modified"
  | "local-added"
  | "remote-added"
  | "local-deleted"
  | "remote-deleted"
  | "local-modified-remote-deleted"
  | "remote-modified-local-deleted"
  | "local-only"
  | "remote-only";

export type TabConflictResolution =
  | "keep-local"
  | "keep-remote"
  | "clone-remote"
  | "delete";

export interface TabMetadataDiff {
  renamed?: { local: string; remote: string };
  language?: { local: string; remote: string };
  pinned?: { local: boolean; remote: boolean };
  locked?: { local: boolean; remote: boolean };
  encoding?: { local: string; remote: string };
  lineEnding?: { local: string; remote: string };
  groupChanged?: boolean;
  bookmarksChanged?: boolean;
}

export interface TabConflictItem {
  tabId: string;
  kind: TabConflictKind;
  isConflict: boolean;
  localTab?: FileTab;
  remoteTab?: FileTab;
  contentDiffers: boolean;
  metadataDiff: TabMetadataDiff;
  availableResolutions: TabConflictResolution[];
  defaultResolution: TabConflictResolution;
}

export interface WorkspaceConflictAnalysis {
  mode: "3-way" | "2-way";
  items: TabConflictItem[];
  conflictCount: number;
  autoMergeCount: number;
  unchangedCount: number;
}

function normalizeBookmarks(bookmarks?: number[]): number[] {
  if (!bookmarks || bookmarks.length === 0) return [];
  return [...new Set(bookmarks)].sort((a, b) => a - b);
}

function arraysEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Computes a deterministic SHA-256 hash of a tab's sync-relevant fields,
 * ignoring ephemeral local UI state (cursor position, fileHandle, dirty flags).
 */
export async function computeTabSyncHash(tab: FileTab): Promise<string> {
  const canonical = {
    name: tab.name,
    content: tab.content,
    language: tab.language,
    encoding: tab.encoding,
    lineEnding: tab.lineEnding,
    previewType: tab.previewType ?? null,
    imageDataUrl: tab.imageDataUrl ?? null,
    isPinned: Boolean(tab.isPinned),
    isLocked: Boolean(tab.isLocked),
    bookmarks: normalizeBookmarks(tab.bookmarks),
    groupId: tab.groupId ?? null,
  };
  return sha256Hex(JSON.stringify(canonical));
}

export async function computeTabSyncHashes(
  tabs: FileTab[],
): Promise<Record<string, string>> {
  const entries = await Promise.all(
    tabs.map(async (tab) => [tab.id, await computeTabSyncHash(tab)] as const),
  );
  return Object.fromEntries(entries);
}

export function computeTabMetadataDiff(
  localTab?: FileTab,
  remoteTab?: FileTab,
): TabMetadataDiff {
  if (!localTab || !remoteTab) return {};
  const diff: TabMetadataDiff = {};

  if (localTab.name !== remoteTab.name) {
    diff.renamed = { local: localTab.name, remote: remoteTab.name };
  }
  if (localTab.language !== remoteTab.language) {
    diff.language = { local: localTab.language, remote: remoteTab.language };
  }
  if (Boolean(localTab.isPinned) !== Boolean(remoteTab.isPinned)) {
    diff.pinned = {
      local: Boolean(localTab.isPinned),
      remote: Boolean(remoteTab.isPinned),
    };
  }
  if (Boolean(localTab.isLocked) !== Boolean(remoteTab.isLocked)) {
    diff.locked = {
      local: Boolean(localTab.isLocked),
      remote: Boolean(remoteTab.isLocked),
    };
  }
  if (localTab.encoding !== remoteTab.encoding) {
    diff.encoding = { local: localTab.encoding, remote: remoteTab.encoding };
  }
  if (localTab.lineEnding !== remoteTab.lineEnding) {
    diff.lineEnding = {
      local: localTab.lineEnding,
      remote: remoteTab.lineEnding,
    };
  }
  if ((localTab.groupId ?? null) !== (remoteTab.groupId ?? null)) {
    diff.groupChanged = true;
  }
  if (
    !arraysEqual(
      normalizeBookmarks(localTab.bookmarks),
      normalizeBookmarks(remoteTab.bookmarks),
    )
  ) {
    diff.bookmarksChanged = true;
  }

  return diff;
}

function getAvailableResolutions(
  hasLocal: boolean,
  hasRemote: boolean,
): TabConflictResolution[] {
  if (hasLocal && hasRemote) {
    return ["keep-local", "keep-remote", "clone-remote"];
  }
  if (hasLocal) {
    return ["keep-local", "delete"];
  }
  return ["keep-remote", "delete"];
}

/**
 * Classifies every tab across local and remote workspaces using exact 3-way
 * comparison when `baseTabHashes` is available, or clean 2-way fallback otherwise.
 */
export async function analyzeWorkspaceConflicts(
  localTabs: FileTab[],
  remoteTabs: FileTab[],
  baseTabHashes?: Record<string, string>,
): Promise<WorkspaceConflictAnalysis> {
  const mode: "3-way" | "2-way" = baseTabHashes ? "3-way" : "2-way";
  const localMap = new Map<string, FileTab>(localTabs.map((t) => [t.id, t]));
  const remoteMap = new Map<string, FileTab>(remoteTabs.map((t) => [t.id, t]));

  // Preserve local order first, then append tabs only present on remote
  const orderedIds: string[] = [];
  const seen = new Set<string>();
  for (const tab of localTabs) {
    if (!seen.has(tab.id)) {
      seen.add(tab.id);
      orderedIds.push(tab.id);
    }
  }
  for (const tab of remoteTabs) {
    if (!seen.has(tab.id)) {
      seen.add(tab.id);
      orderedIds.push(tab.id);
    }
  }

  const [localHashes, remoteHashes] = await Promise.all([
    computeTabSyncHashes(localTabs),
    computeTabSyncHashes(remoteTabs),
  ]);

  let conflictCount = 0;
  let autoMergeCount = 0;
  let unchangedCount = 0;

  const items: TabConflictItem[] = orderedIds.map((tabId) => {
    const localTab = localMap.get(tabId);
    const remoteTab = remoteMap.get(tabId);
    const L = localHashes[tabId];
    const R = remoteHashes[tabId];
    const B = baseTabHashes?.[tabId];

    let kind: TabConflictKind;
    let isConflict: boolean;
    let defaultResolution: TabConflictResolution;

    if (mode === "3-way") {
      if (L && R) {
        if (L === R) {
          kind = "unchanged";
          isConflict = false;
          defaultResolution = "keep-local";
        } else if (B && L !== B && R === B) {
          kind = "local-modified";
          isConflict = false;
          defaultResolution = "keep-local";
        } else if (B && L === B && R !== B) {
          kind = "remote-modified";
          isConflict = false;
          defaultResolution = "keep-remote";
        } else {
          kind = "both-modified";
          isConflict = true;
          defaultResolution = "keep-local";
        }
      } else if (L && !R) {
        if (!B) {
          kind = "local-added";
          isConflict = false;
          defaultResolution = "keep-local";
        } else if (L === B) {
          kind = "remote-deleted";
          isConflict = false;
          defaultResolution = "delete";
        } else {
          kind = "local-modified-remote-deleted";
          isConflict = true;
          defaultResolution = "keep-local";
        }
      } else {
        // !L && R
        if (!B) {
          kind = "remote-added";
          isConflict = false;
          defaultResolution = "keep-remote";
        } else if (R === B) {
          kind = "local-deleted";
          isConflict = false;
          defaultResolution = "delete";
        } else {
          kind = "remote-modified-local-deleted";
          isConflict = true;
          defaultResolution = "keep-remote";
        }
      }
    } else {
      if (L && R) {
        if (L === R) {
          kind = "unchanged";
          isConflict = false;
          defaultResolution = "keep-local";
        } else {
          kind = "both-modified";
          isConflict = true;
          defaultResolution = "keep-local";
        }
      } else if (L && !R) {
        kind = "local-only";
        isConflict = true;
        defaultResolution = "keep-local";
      } else {
        kind = "remote-only";
        isConflict = true;
        defaultResolution = "keep-remote";
      }
    }

    if (kind === "unchanged") {
      unchangedCount++;
    } else if (isConflict) {
      conflictCount++;
    } else {
      autoMergeCount++;
    }

    const contentDiffers =
      localTab && remoteTab
        ? localTab.content !== remoteTab.content ||
          (localTab.imageDataUrl ?? null) !== (remoteTab.imageDataUrl ?? null)
        : true;

    return {
      tabId,
      kind,
      isConflict,
      localTab,
      remoteTab,
      contentDiffers,
      metadataDiff: computeTabMetadataDiff(localTab, remoteTab),
      availableResolutions: getAvailableResolutions(
        Boolean(localTab),
        Boolean(remoteTab),
      ),
      defaultResolution,
    };
  });

  return {
    mode,
    items,
    conflictCount,
    autoMergeCount,
    unchangedCount,
  };
}

export function buildUniqueCloneName(
  baseName: string,
  existingNamesLower: Set<string>,
): string {
  const dotIndex = baseName.lastIndexOf(".");
  const hasExt = dotIndex > 0;
  const stem = hasExt ? baseName.slice(0, dotIndex) : baseName;
  const ext = hasExt ? baseName.slice(dotIndex) : "";

  let attempt = 1;
  while (true) {
    const suffix = attempt === 1 ? " (cloud)" : ` (cloud ${attempt})`;
    const candidate = `${stem}${suffix}${ext}`;
    if (!existingNamesLower.has(candidate.toLowerCase())) {
      existingNamesLower.add(candidate.toLowerCase());
      return candidate;
    }
    attempt++;
  }
}

function sanitizeRemoteTab(tab: FileTab): FileTab {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { fileHandle, ...rest } = stripLegacyRawBuffer(tab);
  return {
    ...rest,
    savedContent: rest.content,
    isModified: false,
  };
}

export interface BuildMergedWorkspaceParams {
  analysis: WorkspaceConflictAnalysis;
  resolutions: Record<string, TabConflictResolution>;
  localDescription?: string;
  localTabGroups?: TabGroup[];
  remoteTabGroups?: TabGroup[];
  localActiveTabId: string | null;
  remoteActiveTabId: string | null;
}

/**
 * Builds the merged workspace content from per-tab resolutions while
 * reconciling orphan `groupId` references and preserving a valid `activeTabId`.
 */
export function buildMergedWorkspaceContent(
  params: BuildMergedWorkspaceParams,
): SerializedWorkspaceContent {
  const {
    analysis,
    resolutions,
    localDescription,
    localTabGroups = [],
    remoteTabGroups = [],
    localActiveTabId,
    remoteActiveTabId,
  } = params;

  const existingNamesLower = new Set<string>();
  for (const item of analysis.items) {
    const resolution = resolutions[item.tabId] ?? item.defaultResolution;
    if (resolution === "delete") continue;
    if (resolution === "keep-local" && item.localTab) {
      existingNamesLower.add(item.localTab.name.toLowerCase());
    } else if (resolution === "keep-remote" && item.remoteTab) {
      existingNamesLower.add(item.remoteTab.name.toLowerCase());
    } else if (resolution === "clone-remote") {
      if (item.localTab) existingNamesLower.add(item.localTab.name.toLowerCase());
    }
  }

  const localGroupMap = new Map<string, TabGroup>(
    localTabGroups.map((g) => [g.id, g]),
  );
  const remoteGroupMap = new Map<string, TabGroup>(
    remoteTabGroups.map((g) => [g.id, g]),
  );
  const mergedTabGroups: TabGroup[] = [...localTabGroups];
  const mergedGroupIds = new Set<string>(localGroupMap.keys());

  const reconcileGroupId = (tab: FileTab): FileTab => {
    if (!tab.groupId) return tab;
    if (mergedGroupIds.has(tab.groupId)) return tab;
    const remoteGroup = remoteGroupMap.get(tab.groupId);
    if (remoteGroup) {
      mergedTabGroups.push(remoteGroup);
      mergedGroupIds.add(remoteGroup.id);
      return tab;
    }
    return { ...tab, groupId: undefined };
  };

  const mergedTabs: FileTab[] = [];

  for (const item of analysis.items) {
    const resolution = resolutions[item.tabId] ?? item.defaultResolution;

    if (resolution === "delete") {
      continue;
    }

    if (resolution === "keep-local") {
      if (item.localTab) {
        mergedTabs.push(reconcileGroupId(item.localTab));
      } else if (item.remoteTab) {
        mergedTabs.push(reconcileGroupId(sanitizeRemoteTab(item.remoteTab)));
      }
      continue;
    }

    if (resolution === "keep-remote") {
      if (item.remoteTab) {
        mergedTabs.push(reconcileGroupId(sanitizeRemoteTab(item.remoteTab)));
      } else if (item.localTab) {
        mergedTabs.push(reconcileGroupId(item.localTab));
      }
      continue;
    }

    // clone-remote: keep local tab and insert cloned remote copy right after it
    if (item.localTab) {
      mergedTabs.push(reconcileGroupId(item.localTab));
    }
    if (item.remoteTab) {
      const clonedName = buildUniqueCloneName(
        item.remoteTab.name,
        existingNamesLower,
      );
      mergedTabs.push(
        reconcileGroupId({
          ...sanitizeRemoteTab(item.remoteTab),
          id: generateUUID(),
          name: clonedName,
        }),
      );
    }
  }

  const mergedIds = new Set(mergedTabs.map((t) => t.id));
  const activeTabId =
    localActiveTabId && mergedIds.has(localActiveTabId)
      ? localActiveTabId
      : remoteActiveTabId && mergedIds.has(remoteActiveTabId)
        ? remoteActiveTabId
        : (mergedTabs[0]?.id ?? null);

  return {
    description: localDescription,
    activeTabId,
    tabs: mergedTabs,
    tabGroups: mergedTabGroups,
  };
}
