import type {
  CursorPosition,
  FileTab,
  SupportedEncoding,
  SupportedLanguage,
  TabGroup,
} from "../../../core/types/file.types";
import {
  detectLanguageFromFilename,
  detectLineEnding,
  getDefaultExtensionForLanguage,
  replaceFileExtension,
  getPreviewTypeForLanguage,
} from "../../../core/utils/fileDetection";
import {
  decodeBuffer,
  deleteRawBuffer,
  encodeText,
  getEncodingDescriptor,
  getRawBuffer,
  retainRawBuffers,
  setRawBuffer,
  stripLegacyRawBuffer,
} from "../../../core/encoding";
import { RecentFilesService } from "../../file-system/services/recentFilesService";
import { generateUUID } from "../../../core/utils/uuid";
import { usePreviewSessionStore } from "../../preview/store/previewSessionStore";
import { dialog, type ConfirmResult } from "../../../shared/dialog/dialogStore";
import {
  areBookmarkArraysEqual,
  normalizeBookmarkLines,
} from "../../../core/utils/bookmarkUtils";
import {
  canMutateTabs,
  createInitialTab,
  debouncedSaveSession,
} from "./sessionHelpers";
import type { EditorSliceCreator, TabsSlice } from "./types";

function isTabModified(
  tab: Pick<FileTab, "savedContent" | "savedEncoding" | "encoding">,
  nextContent: string,
  nextEncoding: SupportedEncoding,
): boolean {
  const baseEncoding = tab.savedEncoding ?? tab.encoding;
  return nextContent !== tab.savedContent || nextEncoding !== baseEncoding;
}

function pruneEmptyTabGroups(
  tabs: FileTab[],
  tabGroups: TabGroup[],
): TabGroup[] {
  const activeGroupIds = new Set(
    tabs.map((t) => t.groupId).filter((id): id is string => Boolean(id)),
  );
  return tabGroups.filter((g) => activeGroupIds.has(g.id));
}

export const createTabsSlice: EditorSliceCreator<TabsSlice> = (set, get) => ({
  tabs: [],
  tabGroups: [],
  activeTabId: null,
  recentTabIds: [],
  activeCursorPos: { line: 1, col: 1, selectedChars: 0 },

  createTab: (name, content = "", lang) => {
    if (!canMutateTabs()) return;
    const { tabs } = get();
    const tabCount = tabs.length + 1;
    const tabName = name || `new ${tabCount}`;
    const detection = detectLanguageFromFilename(tabName);

    const newTab: FileTab = {
      id: generateUUID(),
      name: tabName,
      content,
      savedContent: content,
      language: (lang as SupportedLanguage) || detection.language,
      isModified: false,
      encoding: "UTF-8",
      savedEncoding: "UTF-8",
      lineEnding: detectLineEnding(content),
      previewType: detection.previewType,
      cursorPos: { line: 1, col: 1, selectedChars: 0 },
    };

    const nextTabs = [...tabs, newTab];
    const nextRecent = [
      newTab.id,
      ...(get().recentTabIds || []).filter((id) => id !== newTab.id),
    ];
    set({
      tabs: nextTabs,
      activeTabId: newTab.id,
      recentTabIds: nextRecent,
    });
    debouncedSaveSession(nextTabs, newTab.id, get().tabGroups);
  },

  createTabGroup: (name, color, initialTabId) => {
    const { tabs, tabGroups, activeTabId } = get();
    const groupId = generateUUID();
    const newGroup: TabGroup = {
      id: groupId,
      name: name.trim() || "Group",
      color,
      collapsed: false,
    };

    const nextTabs = initialTabId
      ? tabs.map((t) =>
          t.id === initialTabId ? { ...t, isPinned: false, groupId } : t,
        )
      : tabs;
    const nextGroups = [...tabGroups, newGroup];
    set({ tabs: nextTabs, tabGroups: nextGroups });
    debouncedSaveSession(nextTabs, activeTabId, nextGroups);
    return groupId;
  },

  assignTabToGroup: (tabId, groupId) => {
    const { tabs, tabGroups, activeTabId } = get();
    const targetIdx = tabs.findIndex((t) => t.id === tabId);
    if (targetIdx === -1) return;

    const tab = tabs[targetIdx];
    let nextTabs: FileTab[];
    if (groupId === null) {
      const { groupId: _removed, ...ungroupedTab } = tab;
      if (tab.groupId) {
        const remaining = tabs.filter((t) => t.id !== tabId);
        const firstGroupIdx = remaining.findIndex(
          (t) => t.groupId === tab.groupId,
        );
        let lastGroupIdx = -1;
        for (let i = 0; i < remaining.length; i++) {
          if (remaining[i].groupId === tab.groupId) lastGroupIdx = i;
        }
        if (
          firstGroupIdx !== -1 &&
          targetIdx > firstGroupIdx &&
          targetIdx <= lastGroupIdx
        ) {
          remaining.splice(lastGroupIdx + 1, 0, ungroupedTab);
          nextTabs = remaining;
        } else {
          nextTabs = tabs.map((t) => (t.id === tabId ? ungroupedTab : t));
        }
      } else {
        nextTabs = tabs.map((t) => (t.id === tabId ? ungroupedTab : t));
      }
    } else {
      const updatedTab: FileTab = { ...tab, isPinned: false, groupId };
      const remaining = tabs.filter((t) => t.id !== tabId);
      const firstGroupIdx = remaining.findIndex((t) => t.groupId === groupId);
      let lastGroupIdx = -1;
      for (let i = 0; i < remaining.length; i++) {
        if (remaining[i].groupId === groupId) lastGroupIdx = i;
      }
      if (firstGroupIdx !== -1 && tab.groupId !== groupId) {
        const insertIdx =
          targetIdx < firstGroupIdx ? firstGroupIdx : lastGroupIdx + 1;
        remaining.splice(insertIdx, 0, updatedTab);
        nextTabs = remaining;
      } else {
        nextTabs = tabs.map((t) => (t.id === tabId ? updatedTab : t));
      }
    }

    const nextGroups = pruneEmptyTabGroups(nextTabs, tabGroups);
    set({ tabs: nextTabs, tabGroups: nextGroups });
    debouncedSaveSession(nextTabs, activeTabId, nextGroups);
  },

  updateTabGroup: (groupId, patch) => {
    const { tabs, tabGroups, activeTabId } = get();
    const nextGroups = tabGroups.map((g) =>
      g.id === groupId ? { ...g, ...patch } : g,
    );
    set({ tabGroups: nextGroups });
    debouncedSaveSession(tabs, activeTabId, nextGroups);
  },

  toggleTabGroupCollapse: (groupId) => {
    const { tabs, tabGroups, activeTabId } = get();
    const nextGroups = tabGroups.map((g) =>
      g.id === groupId ? { ...g, collapsed: !g.collapsed } : g,
    );
    set({ tabGroups: nextGroups });
    debouncedSaveSession(tabs, activeTabId, nextGroups);
  },

  ungroupTabGroup: (groupId) => {
    const { tabs, tabGroups, activeTabId } = get();
    const nextTabs = tabs.map((t) => {
      if (t.groupId !== groupId) return t;
      const { groupId: _removed, ...rest } = t;
      return rest;
    });
    const nextGroups = tabGroups.filter((g) => g.id !== groupId);
    set({ tabs: nextTabs, tabGroups: nextGroups });
    debouncedSaveSession(nextTabs, activeTabId, nextGroups);
  },

  closeTabGroup: async (groupId) => {
    const { tabs, tabGroups, activeTabId, recentTabIds } = get();
    const groupTabs = tabs.filter((t) => t.groupId === groupId);
    if (groupTabs.length === 0) {
      const nextGroups = tabGroups.filter((g) => g.id !== groupId);
      set({ tabGroups: nextGroups });
      debouncedSaveSession(tabs, activeTabId, nextGroups);
      return;
    }

    if (groupTabs.some((t) => t.isModified)) {
      const groupName =
        tabGroups.find((g) => g.id === groupId)?.name || "this group";
      const confirmed = await dialog.confirm({
        title: "Unsaved Changes",
        message: `Some tabs in "${groupName}" have unsaved changes.\nAre you sure you want to close them without saving?`,
        confirmText: "Close Without Saving",
        cancelText: "Cancel",
        variant: "warning",
      });
      if (!confirmed) return;
    }

    const closingIds = new Set(groupTabs.map((t) => t.id));
    const nextTabs = tabs.filter((t) => !closingIds.has(t.id));
    const nextRecent = (recentTabIds || []).filter((id) => !closingIds.has(id));
    let nextActiveId = activeTabId;

    if (activeTabId && closingIds.has(activeTabId)) {
      if (
        nextRecent.length > 0 &&
        nextTabs.some((t) => t.id === nextRecent[0])
      ) {
        nextActiveId = nextRecent[0];
      } else if (nextTabs.length > 0) {
        nextActiveId = nextTabs[0].id;
      } else {
        const freshTab = createInitialTab("new 1");
        nextTabs.push(freshTab);
        nextActiveId = freshTab.id;
        nextRecent.push(freshTab.id);
      }
    }

    const nextGroups = tabGroups.filter((g) => g.id !== groupId);
    set({
      tabs: nextTabs,
      tabGroups: nextGroups,
      activeTabId: nextActiveId,
      recentTabIds: nextRecent,
    });
    for (const tid of closingIds) {
      deleteRawBuffer(tid);
      usePreviewSessionStore.getState().clearSession(tid);
    }
    debouncedSaveSession(nextTabs, nextActiveId, nextGroups);
  },

  createTabInGroup: (groupId, options) => {
    const { tabs, tabGroups, activeTabId, recentTabIds } = get();
    const tabCount = tabs.length + 1;
    const tabName = options?.name || `new ${tabCount}`;
    const content = options?.content ?? "";
    const shouldActivate = options?.activate ?? true;
    const detection = detectLanguageFromFilename(tabName);
    const language = options?.language ?? detection.language;
    const previewType = options?.language
      ? getPreviewTypeForLanguage(options.language)
      : detection.previewType;

    const newTab: FileTab = {
      id: generateUUID(),
      name: tabName,
      content,
      savedContent: content,
      language,
      isModified: false,
      encoding: "UTF-8",
      savedEncoding: "UTF-8",
      lineEnding: detectLineEnding(content),
      previewType,
      cursorPos: { line: 1, col: 1, selectedChars: 0 },
      groupId,
    };

    const nextTabs = [...tabs, newTab];
    const nextGroups = tabGroups.map((g) =>
      g.id === groupId ? { ...g, collapsed: false } : g,
    );
    const nextActiveId = shouldActivate ? newTab.id : activeTabId;
    const nextRecent = shouldActivate
      ? [newTab.id, ...(recentTabIds || []).filter((id) => id !== newTab.id)]
      : recentTabIds;
    set({
      tabs: nextTabs,
      tabGroups: nextGroups,
      activeTabId: nextActiveId,
      recentTabIds: nextRecent,
    });
    debouncedSaveSession(nextTabs, nextActiveId, nextGroups);
    return newTab.id;
  },

  closeTab: (id: string) => {
    const { tabs, activeTabId, recentTabIds } = get();
    const targetIdx = tabs.findIndex((t) => t.id === id);
    if (targetIdx === -1) return;

    const closingTab = tabs[targetIdx];
    if (closingTab && closingTab.fileHandle) {
      RecentFilesService.recordClosedFile(closingTab);
      set({ closedFilesStack: RecentFilesService.getClosedFilesStack() });
    }

    const nextTabs = tabs.filter((t) => t.id !== id);
    const nextRecent = (recentTabIds || []).filter((tabId) => tabId !== id);
    let nextActiveId = activeTabId;

    if (activeTabId === id) {
      if (
        nextRecent.length > 0 &&
        nextTabs.some((t) => t.id === nextRecent[0])
      ) {
        nextActiveId = nextRecent[0];
      } else if (nextTabs.length > 0) {
        const newIdx = Math.min(targetIdx, nextTabs.length - 1);
        nextActiveId = nextTabs[newIdx].id;
      } else {
        // Auto-create a fresh tab when closing the last tab
        const freshTab = createInitialTab("new 1");
        nextTabs.push(freshTab);
        nextActiveId = freshTab.id;
        nextRecent.push(freshTab.id);
      }
    }

    const nextGroups = pruneEmptyTabGroups(nextTabs, get().tabGroups);
    set((state) => ({
      tabs: nextTabs,
      tabGroups: nextGroups,
      activeTabId: nextActiveId,
      recentTabIds: nextRecent,
      bypassedPreviewTabIds: state.bypassedPreviewTabIds.filter(
        (tid) => tid !== id,
      ),
    }));
    // Clean up in-memory preview session (sort, page, filter, mergedView) & raw bytes for the closed tab
    deleteRawBuffer(id);
    usePreviewSessionStore.getState().clearSession(id);
    debouncedSaveSession(nextTabs, nextActiveId, nextGroups);
  },

  renameTab: (id: string, newName: string) => {
    const { tabs, activeTabId } = get();
    const updated = tabs.map((t) =>
      t.id === id ? { ...t, name: newName } : t,
    );
    set({ tabs: updated });
    debouncedSaveSession(updated, activeTabId);
  },

  togglePinTab: (id: string) => {
    const { tabs, tabGroups, activeTabId } = get();
    const updated = tabs.map((t) => {
      if (t.id !== id) return t;
      const nextPinned = !t.isPinned;
      if (nextPinned) {
        const { groupId: _removed, ...rest } = t;
        return { ...rest, isPinned: true };
      }
      return { ...t, isPinned: false };
    });
    // Stable sort: Pinned tabs come first
    const pinned = updated.filter((t) => t.isPinned);
    const unpinned = updated.filter((t) => !t.isPinned);
    const nextTabs = [...pinned, ...unpinned];
    const nextGroups = pruneEmptyTabGroups(nextTabs, tabGroups);
    set({ tabs: nextTabs, tabGroups: nextGroups });
    debouncedSaveSession(nextTabs, activeTabId, nextGroups);
  },

  toggleLockTab: (id: string) => {
    const { tabs, activeTabId } = get();
    const nextTabs = tabs.map((t) =>
      t.id === id ? { ...t, isLocked: !t.isLocked } : t,
    );
    set({ tabs: nextTabs });
    debouncedSaveSession(nextTabs, activeTabId);
  },

  closeOtherTabs: async (id: string) => {
    const { tabs } = get();
    const closingTabs = tabs.filter((t) => t.id !== id && !t.isPinned);
    if (closingTabs.length === 0) return;

    const hasUnsaved = closingTabs.some((t) => t.isModified);
    if (hasUnsaved) {
      const confirmed = await dialog.confirm({
        title: "Unsaved Changes",
        message:
          "Some tabs have unsaved changes.\nAre you sure you want to close other tabs without saving?",
        confirmText: "Close Without Saving",
        cancelText: "Cancel",
        variant: "warning",
      });
      if (!confirmed) return;
    }

    const keep = tabs.filter((t) => t.id === id || t.isPinned);
    const nextGroups = pruneEmptyTabGroups(keep, get().tabGroups);
    const nextRecent = [
      id,
      ...keep.filter((t) => t.id !== id).map((t) => t.id),
    ];
    retainRawBuffers(keep.map((t) => t.id));
    set({
      tabs: keep,
      tabGroups: nextGroups,
      activeTabId: id,
      recentTabIds: nextRecent,
    });
    debouncedSaveSession(keep, id, nextGroups);
  },

  closeToRightTabs: async (id: string) => {
    const { tabs, activeTabId } = get();
    const targetIdx = tabs.findIndex((t) => t.id === id);
    if (targetIdx === -1) return;

    const rightTabs = tabs.slice(targetIdx + 1).filter((t) => !t.isPinned);
    if (rightTabs.length === 0) return;

    const hasUnsaved = rightTabs.some((t) => t.isModified);
    if (hasUnsaved) {
      const confirmed = await dialog.confirm({
        title: "Unsaved Changes",
        message:
          "Some tabs to the right have unsaved changes.\nAre you sure you want to close them without saving?",
        confirmText: "Close Without Saving",
        cancelText: "Cancel",
        variant: "warning",
      });
      if (!confirmed) return;
    }

    const rightTabIds = new Set(rightTabs.map((t) => t.id));
    const keep = tabs.filter((t) => !rightTabIds.has(t.id));
    const nextGroups = pruneEmptyTabGroups(keep, get().tabGroups);
    let nextActiveId = activeTabId;
    if (activeTabId && rightTabIds.has(activeTabId)) {
      nextActiveId = id;
    }

    const nextRecent = (get().recentTabIds || []).filter(
      (tid) => !rightTabIds.has(tid),
    );
    retainRawBuffers(keep.map((t) => t.id));
    set({
      tabs: keep,
      tabGroups: nextGroups,
      activeTabId: nextActiveId,
      recentTabIds: nextRecent,
    });
    debouncedSaveSession(keep, nextActiveId, nextGroups);
  },

  closeSavedTabs: () => {
    const { tabs, activeTabId } = get();
    const keep = tabs.filter((t) => t.isModified || t.isPinned);
    if (keep.length === tabs.length) return;

    let nextActiveId = activeTabId;
    if (keep.length === 0) {
      const freshTab = createInitialTab("new 1");
      keep.push(freshTab);
      nextActiveId = freshTab.id;
    } else if (!activeTabId || !keep.some((t) => t.id === activeTabId)) {
      nextActiveId = keep[0].id;
    }

    const keepIds = new Set(keep.map((t) => t.id));
    const nextGroups = pruneEmptyTabGroups(keep, get().tabGroups);
    const nextRecent = (get().recentTabIds || []).filter((tid) =>
      keepIds.has(tid),
    );
    retainRawBuffers(keep.map((t) => t.id));
    set({
      tabs: keep,
      tabGroups: nextGroups,
      activeTabId: nextActiveId,
      recentTabIds: nextRecent,
    });
    debouncedSaveSession(keep, nextActiveId, nextGroups);
  },

  closeAllTabs: () => {
    const freshTab = createInitialTab("new 1");
    retainRawBuffers([freshTab.id]);
    set({
      tabs: [freshTab],
      tabGroups: [],
      activeTabId: freshTab.id,
      recentTabIds: [freshTab.id],
    });
    debouncedSaveSession([freshTab], freshTab.id, []);
  },

  closeAllTabsWithPrompt: async () => {
    const { tabs } = get();
    const hasUnsaved = tabs.some((t) => t.isModified);

    const result = (await dialog.confirm({
      title: "Close All Tabs",
      message: "Are you sure you want to close all open tabs?",
      confirmText: "Close All",
      cancelText: "Cancel",
      variant: hasUnsaved ? "warning" : "info",
      checkbox: hasUnsaved
        ? {
            label: "Close tabs with unsaved changes as well",
            defaultChecked: true,
          }
        : undefined,
    })) as ConfirmResult | boolean;

    const confirmed = typeof result === "boolean" ? result : result.confirmed;
    if (!confirmed) return;

    const discardUnsaved =
      typeof result === "boolean" ? true : Boolean(result.checked);

    if (discardUnsaved) {
      get().closeAllTabs();
    } else {
      const keep = tabs.filter((t) => t.isModified);
      let nextActiveId = keep[0]?.id;
      if (keep.length === 0) {
        const freshTab = createInitialTab("new 1");
        keep.push(freshTab);
        nextActiveId = freshTab.id;
      }
      const keepIds = new Set(keep.map((t) => t.id));
      const nextRecent = (get().recentTabIds || []).filter((tid) =>
        keepIds.has(tid),
      );
      retainRawBuffers(keep.map((t) => t.id));
      set({ tabs: keep, activeTabId: nextActiveId, recentTabIds: nextRecent });
      debouncedSaveSession(keep, nextActiveId);
    }
  },

  extractTab: (tabId: string) => {
    const { tabs, activeTabId, tabGroups } = get();
    const tabToMove = tabs.find((t) => t.id === tabId);
    if (!tabToMove) return null;

    const remainingTabs = tabs.filter((t) => t.id !== tabId);
    let nextActiveId = activeTabId;
    if (activeTabId === tabId) {
      if (remainingTabs.length > 0) {
        nextActiveId = remainingTabs[0].id;
      } else {
        const freshTab = createInitialTab("new 1");
        remainingTabs.push(freshTab);
        nextActiveId = freshTab.id;
      }
    }
    const nextGroups = pruneEmptyTabGroups(remainingTabs, tabGroups);
    const nextRecent = (get().recentTabIds || []).filter((id) => id !== tabId);
    set({
      tabs: remainingTabs,
      tabGroups: nextGroups,
      activeTabId: nextActiveId,
      recentTabIds: nextRecent,
    });
    debouncedSaveSession(remainingTabs, nextActiveId, nextGroups);
    return tabToMove;
  },

  hydrateSession: (tabs: FileTab[], activeTabId: string | null, tabGroups = []) => {
    const restoredTabs: FileTab[] = tabs.map((t) => {
      const cleaned = stripLegacyRawBuffer(t);
      const savedEncoding = cleaned.savedEncoding ?? cleaned.encoding;
      return {
        ...cleaned,
        previewType:
          cleaned.previewType ?? getPreviewTypeForLanguage(cleaned.language),
        savedEncoding,
        isModified: isTabModified(
          { ...cleaned, savedEncoding },
          cleaned.content,
          cleaned.encoding,
        ),
      };
    });
    retainRawBuffers(restoredTabs.map((t) => t.id));
    const nextGroups = pruneEmptyTabGroups(restoredTabs, tabGroups);
    const resolvedActiveId =
      activeTabId && restoredTabs.some((t) => t.id === activeTabId)
        ? activeTabId
        : (restoredTabs[0]?.id ?? null);
    const targetTab = restoredTabs.find((t) => t.id === resolvedActiveId);
    set({
      tabs: restoredTabs,
      tabGroups: nextGroups,
      activeTabId: resolvedActiveId,
      recentTabIds: resolvedActiveId ? [resolvedActiveId] : [],
      activeCursorPos: targetTab?.cursorPos || {
        line: 1,
        col: 1,
        selectedChars: 0,
      },
    });
  },

  setActiveTab: (id: string) => {
    const { tabs, activeTabId, recentTabIds } = get();
    const nextRecent = [
      id,
      ...(recentTabIds || []).filter((tabId) => tabId !== id),
    ];
    if (id === activeTabId) {
      set({ recentTabIds: nextRecent });
      return;
    }
    const targetTab = tabs.find((t) => t.id === id);
    set({
      activeTabId: id,
      recentTabIds: nextRecent,
      activeCursorPos: targetTab?.cursorPos || {
        line: 1,
        col: 1,
        selectedChars: 0,
      },
    });
    debouncedSaveSession(tabs, id);
  },

  updateTabContent: (id: string, content: string) => {
    const { tabs, activeTabId } = get();
    const currentTab = tabs.find((t) => t.id === id);
    if (currentTab && currentTab.content === content) return;

    const nextTabs = tabs.map((t) => {
      if (t.id === id) {
        return {
          ...t,
          content,
          isModified: isTabModified(t, content, t.encoding),
          lineEnding: detectLineEnding(content),
        };
      }
      return t;
    });
    set({ tabs: nextTabs });
    debouncedSaveSession(nextTabs, activeTabId);
  },

  updateCursorPos: (id: string, pos: CursorPosition) => {
    const { tabs } = get();
    const tab = tabs.find((t) => t.id === id);
    if (tab) {
      tab.cursorPos = pos;
    }
    set({ activeCursorPos: pos });
  },

  updateTabBookmarks: (id: string, bookmarks: number[]) => {
    const { tabs, activeTabId, tabGroups } = get();
    const targetTab = tabs.find((t) => t.id === id);
    if (!targetTab) return;

    const normalized = normalizeBookmarkLines(bookmarks);
    if (areBookmarkArraysEqual(targetTab.bookmarks, normalized)) {
      return;
    }

    const nextTabs = tabs.map((t) =>
      t.id === id ? { ...t, bookmarks: normalized } : t,
    );
    set({ tabs: nextTabs });
    debouncedSaveSession(nextTabs, activeTabId, tabGroups);
  },

  reorderTabs: (fromIdx: number, toIdx: number) => {
    const { tabs, tabGroups, activeTabId } = get();
    if (
      fromIdx < 0 ||
      fromIdx >= tabs.length ||
      toIdx < 0 ||
      toIdx >= tabs.length ||
      fromIdx === toIdx
    ) {
      return;
    }

    const sourceTab = tabs[fromIdx];
    const targetTab = tabs[toIdx];

    // Only allow reordering within the same pin group (pinned <-> pinned, unpinned <-> unpinned)
    if (Boolean(sourceTab.isPinned) !== Boolean(targetTab.isPinned)) {
      return;
    }

    const updated = [...tabs];
    const [moved] = updated.splice(fromIdx, 1);

    let nextGroupId = moved.groupId;
    if (!sourceTab.isPinned && sourceTab.groupId !== targetTab.groupId) {
      nextGroupId = targetTab.groupId;
    }

    const updatedMoved =
      nextGroupId !== undefined
        ? { ...moved, groupId: nextGroupId }
        : (() => {
            const { groupId: _removed, ...rest } = moved;
            return rest;
          })();
    updated.splice(toIdx, 0, updatedMoved);
    const nextGroups = pruneEmptyTabGroups(updated, tabGroups);
    set({ tabs: updated, tabGroups: nextGroups });
    debouncedSaveSession(updated, activeTabId, nextGroups);
  },

  moveTabToEnd: (tabId: string) => {
    const { tabs, tabGroups, activeTabId } = get();
    const idx = tabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return;
    const tab = tabs[idx];
    if (tab.isPinned) return;

    const { groupId: _removed, ...ungroupedTab } = tab;
    const remaining = tabs.filter((t) => t.id !== tabId);
    const nextTabs = [...remaining, ungroupedTab];
    const nextGroups = pruneEmptyTabGroups(nextTabs, tabGroups);
    set({ tabs: nextTabs, tabGroups: nextGroups });
    debouncedSaveSession(nextTabs, activeTabId, nextGroups);
  },

  moveTabGroupToTarget: (groupId, target) => {
    const { tabs, tabGroups, activeTabId } = get();
    const groupTabs = tabs.filter((t) => t.groupId === groupId);
    if (groupTabs.length === 0) return;

    const firstGroupIdx = tabs.findIndex((t) => t.groupId === groupId);
    const remaining = tabs.filter((t) => t.groupId !== groupId);

    const computeGroupInsertIndex = (targetGroupId: string): number | null => {
      const origTargetFirst = tabs.findIndex(
        (t) => t.groupId === targetGroupId,
      );
      if (origTargetFirst === -1) return null;
      if (firstGroupIdx < origTargetFirst) {
        let lastRemIdx = -1;
        for (let i = 0; i < remaining.length; i++) {
          if (remaining[i].groupId === targetGroupId) lastRemIdx = i;
        }
        return lastRemIdx !== -1 ? lastRemIdx + 1 : remaining.length;
      }
      const firstRemIdx = remaining.findIndex(
        (t) => t.groupId === targetGroupId,
      );
      return firstRemIdx !== -1 ? firstRemIdx : 0;
    };

    let insertIdx: number | null = null;
    if (target.type === "end") {
      insertIdx = remaining.length;
    } else if (target.type === "tab") {
      const targetTab = tabs.find((t) => t.id === target.tabId);
      if (!targetTab || targetTab.isPinned) return;
      if (targetTab.groupId && targetTab.groupId !== groupId) {
        insertIdx = computeGroupInsertIndex(targetTab.groupId);
      } else {
        const origTargetIdx = tabs.findIndex((t) => t.id === target.tabId);
        const remIdx = remaining.findIndex((t) => t.id === target.tabId);
        if (remIdx === -1) return;
        insertIdx = firstGroupIdx < origTargetIdx ? remIdx + 1 : remIdx;
      }
    } else if (target.groupId !== groupId) {
      insertIdx = computeGroupInsertIndex(target.groupId);
    }

    if (insertIdx === null) return;

    const nextTabs = [...remaining];
    nextTabs.splice(insertIdx, 0, ...groupTabs);
    set({ tabs: nextTabs });
    debouncedSaveSession(nextTabs, activeTabId, tabGroups);
  },

  setLanguageForActiveTab: (lang: SupportedLanguage) => {
    const { tabs, activeTabId } = get();
    const activeTab = tabs.find((t) => t.id === activeTabId);
    if (!activeTab) return;

    const newExt = getDefaultExtensionForLanguage(lang);
    const updatedName = replaceFileExtension(activeTab.name, newExt);
    const updatedPreviewType = getPreviewTypeForLanguage(lang);

    const nextTabs = tabs.map((t) => {
      if (t.id === activeTab.id) {
        return {
          ...t,
          language: lang,
          name: updatedName,
          previewType: updatedPreviewType,
          isModified: true,
        };
      }
      return t;
    });

    set({ tabs: nextTabs });
    debouncedSaveSession(nextTabs, activeTabId);
  },

  convertLineEnding: (tabId: string, target: "CRLF" | "LF") => {
    const { tabs, activeTabId } = get();
    const nextTabs = tabs.map((t) => {
      if (t.id === tabId) {
        const normalized = t.content.replace(/\r\n|\r|\n/g, "\n");
        const converted =
          target === "CRLF" ? normalized.replace(/\n/g, "\r\n") : normalized;
        return {
          ...t,
          content: converted,
          lineEnding: target,
          isModified: isTabModified(t, converted, t.encoding),
        };
      }
      return t;
    });
    set({ tabs: nextTabs });
    debouncedSaveSession(nextTabs, activeTabId);
  },

  setEncodingForActiveTab: async (encoding: SupportedEncoding) => {
    get().flushCurrentTabContent?.();
    const { tabs, activeTabId } = get();
    const activeTab = tabs.find((t) => t.id === activeTabId);
    if (
      !activeTab ||
      activeTab.isLocked ||
      activeTab.imageDataUrl ||
      activeTab.encoding === encoding
    ) {
      return;
    }

    let rawBytes = getRawBuffer(activeTab.id);
    if (!rawBytes && activeTab.fileHandle) {
      try {
        const file = await activeTab.fileHandle.getFile();
        rawBytes = new Uint8Array(await file.arrayBuffer());
        setRawBuffer(activeTab.id, rawBytes);
      } catch {
        return;
      }
    }
    if (!rawBytes) return;

    const targetDesc = getEncodingDescriptor(encoding);
    if (activeTab.isModified) {
      const confirmed = await dialog.confirm({
        title: "Discard Unsaved Changes?",
        message: `Reopening "${activeTab.name}" with ${targetDesc.label} will discard your unsaved changes. Continue?`,
        confirmText: "Reopen",
        cancelText: "Cancel",
        variant: "warning",
      });
      if (!confirmed) return;
    }

    const newContent = decodeBuffer(rawBytes, targetDesc.id);
    const nextLineEnding = detectLineEnding(newContent);
    const latestTabs = get().tabs;
    const latestActiveId = get().activeTabId;
    const nextTabs = latestTabs.map((t) =>
      t.id === activeTab.id
        ? {
            ...t,
            encoding: targetDesc.id,
            savedEncoding: targetDesc.id,
            content: newContent,
            savedContent: newContent,
            lineEnding: nextLineEnding,
            isModified: false,
          }
        : t,
    );
    set({ tabs: nextTabs });
    debouncedSaveSession(nextTabs, latestActiveId);
  },

  convertEncodingForActiveTab: async (encoding: SupportedEncoding) => {
    get().flushCurrentTabContent?.();
    const { tabs, activeTabId } = get();
    const activeTab = tabs.find((t) => t.id === activeTabId);
    if (
      !activeTab ||
      activeTab.isLocked ||
      activeTab.imageDataUrl ||
      activeTab.encoding === encoding
    ) {
      return;
    }

    const targetDesc = getEncodingDescriptor(encoding);
    if (!targetDesc.canEncode) return;

    const { bytes, replacedCount } = encodeText(
      activeTab.content,
      targetDesc.id,
    );
    if (replacedCount > 0) {
      const confirmed = await dialog.confirm({
        title: "Characters May Be Lost",
        message: `${replacedCount.toLocaleString()} character${replacedCount === 1 ? "" : "s"} in "${activeTab.name}" cannot be represented in ${targetDesc.label} and will be replaced with '?'. Continue?`,
        confirmText: "Convert Anyway",
        cancelText: "Cancel",
        variant: "warning",
      });
      if (!confirmed) return;
    }

    const latestTabs = get().tabs;
    const latestActiveId = get().activeTabId;
    const latestTab = latestTabs.find((t) => t.id === activeTab.id);
    if (!latestTab || latestTab.isLocked || latestTab.imageDataUrl) return;
    if (latestTab.content !== activeTab.content) return;

    // Keep original disk bytes intact in rawBufferStore until save/reload so
    // users can still "Reopen with Encoding" if they converted by mistake.
    const nextContent =
      replacedCount > 0 ? decodeBuffer(bytes, targetDesc.id) : latestTab.content;
    const nextLineEnding = detectLineEnding(nextContent);
    const nextTabs = latestTabs.map((t) =>
      t.id === activeTab.id
        ? {
            ...t,
            encoding: targetDesc.id,
            content: nextContent,
            lineEnding: nextLineEnding,
            isModified: isTabModified(t, nextContent, targetDesc.id),
          }
        : t,
    );
    set({ tabs: nextTabs });
    debouncedSaveSession(nextTabs, latestActiveId);
  },

  insertDateTime: (tabId: string, format: "short" | "long" = "short") => {
    const now = new Date();
    const text =
      format === "short"
        ? now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) +
          " " +
          now.toLocaleDateString()
        : now.toLocaleString();
    const { tabs, activeTabId } = get();
    const nextTabs = tabs.map((t) => {
      if (t.id === tabId) {
        let updated: string;
        if (t.cursorPos && t.cursorPos.line > 0) {
          const lines = t.content.split("\n");
          const lineIdx = Math.min(
            Math.max(0, t.cursorPos.line - 1),
            lines.length - 1,
          );
          const lineStr = lines[lineIdx] ?? "";
          const colIdx = Math.min(
            Math.max(0, t.cursorPos.col - 1),
            lineStr.length,
          );
          lines[lineIdx] =
            lineStr.slice(0, colIdx) + text + lineStr.slice(colIdx);
          updated = lines.join("\n");
        } else {
          updated =
            t.content +
            (t.content.endsWith("\n") || t.content === "" ? "" : "\n") +
            text +
            "\n";
        }
        return {
          ...t,
          content: updated,
          isModified: true,
        };
      }
      return t;
    });
    set({ tabs: nextTabs });
    debouncedSaveSession(nextTabs, activeTabId);
  },
});
