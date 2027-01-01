import type { FileTab, PreviewMode } from "../../../core/types/file.types";
import { loadSessionTabs } from "../../../core/utils/idbStorage";
import { RecentFilesService } from "../../file-system/services/recentFilesService";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { loadInitialTabs } from "./sessionHelpers";
import type { EditorSliceCreator, SettingsViewSlice } from "./types";

export const createSettingsViewSlice: EditorSliceCreator<SettingsViewSlice> = (
  set,
) => ({
  previewMode: "split",
  isSearching: false,
  bypassedPreviewTabIds: [],

  bypassPreviewThreshold: (tabId: string) => {
    set((state) => ({
      bypassedPreviewTabIds: state.bypassedPreviewTabIds.includes(tabId)
        ? state.bypassedPreviewTabIds
        : [...state.bypassedPreviewTabIds, tabId],
    }));
  },

  resetBypassedPreviewThreshold: (tabId?: string) => {
    set((state) => ({
      bypassedPreviewTabIds: tabId
        ? state.bypassedPreviewTabIds.filter((id) => id !== tabId)
        : [],
    }));
  },

  initStore: async () => {
    await useSettingsStore.getState().initSettings();

    try {
      const recents = await RecentFilesService.init();
      set({ recentFiles: recents });
    } catch (e) {
      console.warn("Failed to load recent files during initStore", e);
    }

    const saved = await loadSessionTabs();
    if (saved && saved.tabs && saved.tabs.length > 0) {
      const restoredTabs: FileTab[] = saved.tabs.map((t) => ({
        ...t,
        isModified: t.content !== t.savedContent,
      }));
      const activeGroupIds = new Set(
        restoredTabs
          .map((t) => t.groupId)
          .filter((id): id is string => Boolean(id)),
      );
      const restoredGroups = (saved.tabGroups || []).filter((g) =>
        activeGroupIds.has(g.id),
      );
      const restoredActiveId =
        saved.activeTabId &&
        restoredTabs.some((x) => x.id === saved.activeTabId)
          ? saved.activeTabId
          : restoredTabs[0].id;
      const targetTab = restoredTabs.find((x) => x.id === restoredActiveId);
      set({
        tabs: restoredTabs,
        tabGroups: restoredGroups,
        activeTabId: restoredActiveId,
        recentTabIds: [restoredActiveId],
        activeCursorPos: targetTab?.cursorPos || {
          line: 1,
          col: 1,
          selectedChars: 0,
        },
      });
      return { isFreshSession: false };
    } else {
      const defaultTabs = await loadInitialTabs();
      const activeTab = defaultTabs[0];
      set({
        tabs: defaultTabs,
        activeTabId: activeTab.id,
        recentTabIds: [activeTab.id],
        activeCursorPos: activeTab.cursorPos || {
          line: 1,
          col: 1,
          selectedChars: 0,
        },
      });
      return { isFreshSession: true };
    }
  },

  setPreviewMode: (mode: PreviewMode) => {
    set({ previewMode: mode });
  },

  toggleSearch: (show?: boolean) => {
    set((state) => {
      const nextIsSearching =
        typeof show === "boolean" ? show : !state.isSearching;
      return {
        isSearching: nextIsSearching,
        ...(nextIsSearching && state.previewMode === "preview-only"
          ? { previewMode: "editor-only" as const }
          : {}),
      };
    });
  },
});
