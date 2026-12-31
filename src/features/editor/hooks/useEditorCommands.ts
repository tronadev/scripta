import { useCallback } from "react";
import { useEditorView } from "../context/useEditorView";
import { useEditorStore } from "../../tabs/store";
import { useSettingsStore } from "../../settings/store/settingsStore";
import type { EditorPaneId } from "../bridge/types";
import * as cmd from "../../../core/utils/editorCommands";
import { getBookmarksFromContent } from "../../../core/utils/bookmarkUtils";
import {
  formatJsonContent,
  minifyJsonContent,
  sortJsonContentKeys,
} from "../../preview/services/jsonTableOps";

export function useEditorCommands(paneId?: EditorPaneId) {
  const { getPaneBridge } = useEditorView();
  const activeTabId = useEditorStore((s) => s.activeTabId);
  const convertLineEnding = useEditorStore((s) => s.convertLineEnding);
  const insertDateTime = useEditorStore((s) => s.insertDateTime);

  const runWithView = useCallback(
    (fn: (view: import("@codemirror/view").EditorView) => boolean | void) => {
      const bridge = getPaneBridge(paneId);
      if (!bridge) return;
      bridge.runCommand(fn);
    },
    [getPaneBridge, paneId],
  );

  return {
    // History
    undo: () => runWithView(cmd.cmUndo),
    redo: () => runWithView(cmd.cmRedo),

    // Line operations
    duplicateLine: () => runWithView(cmd.duplicateLine),
    deleteLine: () => runWithView(cmd.deleteLine),
    moveLineUp: () => runWithView(cmd.cmMoveLineUp),
    moveLineDown: () => runWithView(cmd.cmMoveLineDown),
    joinLines: () => runWithView(cmd.joinLines),

    // Comments
    toggleComment: () => runWithView(cmd.cmToggleComment),
    toggleBlockComment: () => runWithView(cmd.cmToggleBlockComment),

    // Case conversions
    toUpperCase: () => runWithView(cmd.toUpperCase),
    toLowerCase: () => runWithView(cmd.toLowerCase),
    toProperCase: () => runWithView(cmd.toProperCase),
    toTitleCase: () => runWithView(cmd.toTitleCase),
    invertCase: () => runWithView(cmd.invertCase),

    // Sorting
    sortLinesAscending: () => runWithView(cmd.sortLinesAscending),
    sortLinesDescending: () => runWithView(cmd.sortLinesDescending),
    sortLinesIntegerAsc: () => runWithView(cmd.sortLinesIntegerAsc),
    sortLinesIntegerDesc: () => runWithView(cmd.sortLinesIntegerDesc),

    // Blank operations
    trimTrailing: () => runWithView(cmd.trimTrailing),
    trimLeading: () => runWithView(cmd.trimLeading),
    trimBoth: () => runWithView(cmd.trimBoth),
    eolToSpace: () => runWithView(cmd.eolToSpace),
    removeEmptyLines: () => runWithView(cmd.removeEmptyLines),
    removeDuplicateLines: () => runWithView(cmd.removeDuplicateLines),

    // Unicode conversions
    toggleUnicodeHex: () => runWithView(cmd.toggleUnicodeHex),

    // JSON transforms (respects jsonIndent preference and locked tabs)
    formatJson: () => {
      if (!activeTabId) return;
      const { tabs, updateTabContent } = useEditorStore.getState();
      const tab = tabs.find((t) => t.id === activeTabId);
      if (!tab || tab.isLocked || tab.language !== "json") return;
      const indent = useSettingsStore.getState().settings.jsonIndent ?? 2;
      const next = formatJsonContent(tab.content, indent);
      if (next !== null && next !== tab.content) {
        updateTabContent(activeTabId, next);
      }
    },
    minifyJson: () => {
      if (!activeTabId) return;
      const { tabs, updateTabContent } = useEditorStore.getState();
      const tab = tabs.find((t) => t.id === activeTabId);
      if (!tab || tab.isLocked || tab.language !== "json") return;
      const next = minifyJsonContent(tab.content);
      if (next !== null && next !== tab.content) {
        updateTabContent(activeTabId, next);
      }
    },
    sortJsonKeys: () => {
      if (!activeTabId) return;
      const { tabs, updateTabContent } = useEditorStore.getState();
      const tab = tabs.find((t) => t.id === activeTabId);
      if (!tab || tab.isLocked || tab.language !== "json") return;
      const indent = useSettingsStore.getState().settings.jsonIndent ?? 2;
      const next = sortJsonContentKeys(tab.content, indent, "asc");
      if (next !== null && next !== tab.content) {
        updateTabContent(activeTabId, next);
      }
    },

    // Document operations (Store level)
    convertLineEnding: (target: "CRLF" | "LF") => {
      if (activeTabId) convertLineEnding(activeTabId, target);
    },
    insertDateTime: (format: "short" | "long" = "short") => {
      const now = new Date();
      const text =
        format === "short"
          ? now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) +
            " " +
            now.toLocaleDateString()
          : now.toLocaleString();

      const bridge = getPaneBridge(paneId);
      if (bridge) {
        bridge.insertText(text);
      } else if (activeTabId) {
        insertDateTime(activeTabId, format);
      }
    },
    insertText: (text: string) => {
      const bridge = getPaneBridge(paneId);
      if (bridge) {
        bridge.insertText(text);
      } else if (activeTabId) {
        const { tabs, updateTabContent } = useEditorStore.getState();
        const tab = tabs.find((t) => t.id === activeTabId);
        if (tab) updateTabContent(activeTabId, tab.content + text);
      }
    },

    // Code Folding
    foldAll: () => runWithView(cmd.cmFoldAll),
    unfoldAll: () => runWithView(cmd.cmUnfoldAll),

    // Line Bookmarking (routed through IEditorBridge with preview-only store fallback)
    toggleBookmark: (line?: number) => {
      const bridge = getPaneBridge(paneId);
      if (bridge) {
        bridge.toggleBookmark(line);
        return;
      }
      if (line === undefined || !activeTabId) return;
      const { tabs, updateTabBookmarks } = useEditorStore.getState();
      const tab = tabs.find((t) => t.id === activeTabId);
      if (!tab) return;
      const current = tab.bookmarks ?? [];
      const next = current.includes(line)
        ? current.filter((n) => n !== line)
        : [...current, line];
      updateTabBookmarks(activeTabId, next);
    },
    nextBookmark: () => {
      return getPaneBridge(paneId)?.nextBookmark() ?? false;
    },
    prevBookmark: () => {
      return getPaneBridge(paneId)?.prevBookmark() ?? false;
    },
    clearBookmarks: () => {
      const bridge = getPaneBridge(paneId);
      if (bridge) {
        bridge.clearBookmarks();
        return;
      }
      if (activeTabId) {
        useEditorStore.getState().updateTabBookmarks(activeTabId, []);
      }
    },
    jumpToBookmark: (line: number) => {
      getPaneBridge(paneId)?.jumpToBookmark(line);
    },
    getBookmarks: () => {
      const bridge = getPaneBridge(paneId);
      if (bridge) {
        return bridge.getBookmarks();
      }
      if (!activeTabId) return [];
      const tab = useEditorStore
        .getState()
        .tabs.find((t) => t.id === activeTabId);
      if (!tab) return [];
      return getBookmarksFromContent(tab.content, tab.bookmarks);
    },

    // Navigation / Go to
    goToLine: (lineNum: number, col = 1) => {
      getPaneBridge(paneId)?.goToLine(lineNum, col);
    },
    goToOffset: (offset: number) => {
      getPaneBridge(paneId)?.goToOffset(offset);
    },
    getCurrentPosition: () => {
      const bridge = getPaneBridge(paneId);
      if (!bridge) {
        return {
          line: 1,
          col: 1,
          maxLines: 1,
          offset: 0,
          maxOffset: 0,
        };
      }
      return bridge.getCursorSnapshot();
    },
  };
}
