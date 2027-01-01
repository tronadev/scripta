import { setRawBuffer } from "../../../core/encoding";
import { detectLineEnding } from "../../../core/utils/fileDetection";
import { checkExternalFileChanges } from "../../file-system/data/fileWatcher";
import { debouncedSaveSession } from "./sessionHelpers";
import type { EditorSliceCreator, ExternalWatcherSlice } from "./types";

export const createExternalWatcherSlice: EditorSliceCreator<
  ExternalWatcherSlice
> = (set, get) => ({
  externalAlert: null,

  checkActiveTabExternalChanges: async () => {
    const { tabs, activeTabId, externalAlert } = get();
    if (externalAlert) return;

    const activeTab = tabs.find((t) => t.id === activeTabId);
    if (!activeTab || !activeTab.fileHandle) return;

    const event = await checkExternalFileChanges(activeTab);
    if (event.type === "DELETED") {
      set({
        externalAlert: {
          tabId: activeTab.id,
          filename: activeTab.name,
          type: "DELETED",
        },
      });
    } else if (event.type === "MODIFIED_EXTERNALLY") {
      set({
        externalAlert: {
          tabId: activeTab.id,
          filename: activeTab.name,
          type: "MODIFIED_EXTERNALLY",
          newContent: event.newContent,
          diskLastModified: event.diskLastModified,
          newEncoding: event.newEncoding,
          newRawBytes: event.newRawBytes,
        },
      });
    }
  },

  handleExternalKeepContent: (tabId: string) => {
    const { tabs, activeTabId } = get();
    const nextTabs = tabs.map((t) => {
      if (t.id === tabId) {
        return {
          ...t,
          fileHandle: undefined,
          isModified: true,
        };
      }
      return t;
    });
    set({ tabs: nextTabs, externalAlert: null });
    debouncedSaveSession(nextTabs, activeTabId);
  },

  handleExternalCloseTab: (tabId: string) => {
    get().closeTab(tabId);
    set({ externalAlert: null });
  },

  handleExternalReloadDisk: (
    tabId: string,
    newContent: string,
    diskLastModified: number,
    newEncoding,
    newRawBytes,
  ) => {
    if (newRawBytes) {
      setRawBuffer(tabId, newRawBytes);
    }
    const { tabs, activeTabId } = get();
    const nextTabs = tabs.map((t) => {
      if (t.id === tabId) {
        const resolvedEncoding = newEncoding ?? t.encoding;
        return {
          ...t,
          content: newContent,
          savedContent: newContent,
          encoding: resolvedEncoding,
          savedEncoding: resolvedEncoding,
          lineEnding: detectLineEnding(newContent),
          fileLastModified: diskLastModified,
          isModified: false,
        };
      }
      return t;
    });
    set({ tabs: nextTabs, externalAlert: null });
    debouncedSaveSession(nextTabs, activeTabId);
  },

  handleExternalKeepMyChanges: (tabId: string) => {
    const { tabs, activeTabId } = get();
    const nextTabs = tabs.map((t) => {
      if (t.id === tabId) {
        return {
          ...t,
          fileLastModified: Date.now(),
        };
      }
      return t;
    });
    set({ tabs: nextTabs, externalAlert: null });
    debouncedSaveSession(nextTabs, activeTabId);
  },

  clearExternalAlert: () => {
    set({ externalAlert: null });
  },
});
