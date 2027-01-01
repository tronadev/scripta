import { useCallback, useEffect } from "react";
import { useEditorStore } from "../../tabs/store";
import { useEditorView } from "../context/useEditorView";
import {
  buildSearchRegex,
  clearAllMarksInEditor,
  clearLiveSearchHighlights,
  findAllMatchesInText,
  findInEditor,
  markAllInEditor,
  matchesFileFilters,
  replaceAllInEditor,
  replaceInEditor,
  syncLiveSearchHighlights,
  unescapeExtended,
  type WorkspaceMatchResult,
} from "../services/searchService";
import { useSearchSessionStore } from "../store/searchSessionStore";

export interface FindActionOptions {
  focusEditor?: boolean;
}

/**
 * Shared Find & Replace controller used by both CompactFindReplaceBar and
 * FindReplaceModal so search state, live match highlights, and all actions
 * stay consistent when switching modes or resizing viewports.
 */
export function useFindReplace() {
  const isSearching = useEditorStore((s) => s.isSearching);
  const toggleSearch = useEditorStore((s) => s.toggleSearch);
  const tabs = useEditorStore((s) => s.tabs);
  const activeTabId = useEditorStore((s) => s.activeTabId);
  const setActiveTab = useEditorStore((s) => s.setActiveTab);
  const updateTabContent = useEditorStore((s) => s.updateTabContent);
  const activeTabDocContent = useEditorStore(
    (s) => s.tabs.find((t) => t.id === s.activeTabId)?.content ?? "",
  );
  const { viewRef } = useEditorView();

  const activeTab = useSearchSessionStore((s) => s.activeTab);
  const options = useSearchSessionStore((s) => s.options);
  const showReplaceRow = useSearchSessionStore((s) => s.showReplaceRow);
  const statusMessage = useSearchSessionStore((s) => s.statusMessage);
  const matchIndex = useSearchSessionStore((s) => s.matchIndex);
  const matchTotal = useSearchSessionStore((s) => s.matchTotal);
  const hasInvalidRegex = useSearchSessionStore((s) => s.hasInvalidRegex);
  const markedLines = useSearchSessionStore((s) => s.markedLines);
  const markedCount = useSearchSessionStore((s) => s.markedCount);
  const workspaceResults = useSearchSessionStore((s) => s.workspaceResults);
  const preloadedForOpen = useSearchSessionStore((s) => s.preloadedForOpen);

  const setActiveTabType = useSearchSessionStore((s) => s.setActiveTab);
  const setOptions = useSearchSessionStore((s) => s.setOptions);
  const patchOptions = useSearchSessionStore((s) => s.patchOptions);
  const setShowReplaceRow = useSearchSessionStore((s) => s.setShowReplaceRow);
  const toggleReplaceRow = useSearchSessionStore((s) => s.toggleReplaceRow);
  const setStatusMessage = useSearchSessionStore((s) => s.setStatusMessage);
  const setMatchStats = useSearchSessionStore((s) => s.setMatchStats);
  const setMarks = useSearchSessionStore((s) => s.setMarks);
  const setWorkspaceResults = useSearchSessionStore(
    (s) => s.setWorkspaceResults,
  );
  const setPreloadedForOpen = useSearchSessionStore(
    (s) => s.setPreloadedForOpen,
  );

  // Preload selected single-line editor text once per open search session
  useEffect(() => {
    if (!isSearching) {
      if (preloadedForOpen) {
        setPreloadedForOpen(false);
      }
      return;
    }
    if (preloadedForOpen) return;

    setPreloadedForOpen(true);
    queueMicrotask(() => {
      setStatusMessage("");
      const view = viewRef.current;
      if (!view) return;
      const sel = view.state.selection.main;
      if (!sel.empty) {
        const selText = view.state.sliceDoc(sel.from, sel.to);
        if (selText && selText.length <= 100 && !selText.includes("\n")) {
          patchOptions({ findText: selText });
        }
      }
    });
  }, [
    isSearching,
    preloadedForOpen,
    setPreloadedForOpen,
    setStatusMessage,
    patchOptions,
    viewRef,
  ]);

  const syncStatsForView = useCallback(
    (fallbackIndex = 0, fallbackTotal = 0) => {
      const view = viewRef.current;
      if (!view || !options.findText) {
        setMatchStats(fallbackIndex, fallbackTotal, false);
        return;
      }
      const res = syncLiveSearchHighlights(view, options.findText, options);
      setMatchStats(
        fallbackIndex || res.index,
        fallbackTotal || res.total,
        false,
      );
    },
    [viewRef, options, setMatchStats],
  );

  // Keep live CodeMirror match highlights & counter synced without stealing focus
  useEffect(() => {
    const view = viewRef.current;
    if (!isSearching) {
      if (view) clearLiveSearchHighlights(view);
      return;
    }

    if (!options.findText) {
      if (view) clearLiveSearchHighlights(view);
      setMatchStats(0, 0, false);
      return;
    }

    const regex = buildSearchRegex(options.findText, {
      ...options,
      global: true,
    });

    if (!regex) {
      if (view) clearLiveSearchHighlights(view);
      setMatchStats(0, 0, true);
      return;
    }

    const timer = setTimeout(() => {
      const currentView = viewRef.current;
      if (!currentView) return;
      const res = syncLiveSearchHighlights(
        currentView,
        options.findText,
        options,
      );
      setMatchStats(res.index, res.total, false);
    }, 60);

    return () => {
      clearTimeout(timer);
      if (!useEditorStore.getState().isSearching && view) {
        clearLiveSearchHighlights(view);
      }
    };
  }, [
    isSearching,
    options,
    activeTabId,
    activeTabDocContent,
    setMatchStats,
    viewRef,
  ]);

  const handleClose = useCallback(() => {
    if (viewRef.current) {
      clearLiveSearchHighlights(viewRef.current);
    }
    setPreloadedForOpen(false);
    toggleSearch(false);
    viewRef.current?.focus();
  }, [toggleSearch, setPreloadedForOpen, viewRef]);

  // Close on Escape when search UI is active
  useEffect(() => {
    if (!isSearching) return;
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [isSearching, handleClose]);

  const handleFindNext = useCallback(
    (actionOpts?: FindActionOptions) => {
      if (!viewRef.current || !options.findText) return;
      const res = findInEditor(viewRef.current, options.findText, {
        ...options,
        backward: false,
        focusEditor: actionOpts?.focusEditor ?? true,
      });
      if (res.found) {
        setStatusMessage(`Match ${res.index} of ${res.total}`);
        syncStatsForView(res.index, res.total);
      } else {
        setStatusMessage("No matches found.");
        setMatchStats(0, res.total, false);
      }
    },
    [viewRef, options, setStatusMessage, syncStatsForView, setMatchStats],
  );

  const handleFindPrev = useCallback(
    (actionOpts?: FindActionOptions) => {
      if (!viewRef.current || !options.findText) return;
      const res = findInEditor(viewRef.current, options.findText, {
        ...options,
        backward: true,
        focusEditor: actionOpts?.focusEditor ?? true,
      });
      if (res.found) {
        setStatusMessage(`Match ${res.index} of ${res.total}`);
        syncStatsForView(res.index, res.total);
      } else {
        setStatusMessage("No matches found.");
        setMatchStats(0, res.total, false);
      }
    },
    [viewRef, options, setStatusMessage, syncStatsForView, setMatchStats],
  );

  const handleCount = useCallback(() => {
    if (!viewRef.current || !options.findText) return;
    const doc = viewRef.current.state.doc.toString();
    const matches = findAllMatchesInText(doc, options.findText, options);
    setStatusMessage(`Found ${matches.length} occurrence(s).`);
    setMatchStats(matches.length > 0 ? matchIndex || 1 : 0, matches.length);
  }, [viewRef, options, setStatusMessage, setMatchStats, matchIndex]);

  const handleFindAllInCurrent = useCallback(() => {
    if (!viewRef.current || !options.findText) return;
    const doc = viewRef.current.state.doc.toString();
    const matches = findAllMatchesInText(doc, options.findText, options);
    const currTab = tabs.find((t) => t.id === activeTabId);
    if (currTab) {
      setWorkspaceResults([
        {
          tabId: currTab.id,
          tabName: currTab.name,
          matches,
        },
      ]);
      setActiveTabType("workspace");
      setStatusMessage(`Found ${matches.length} matches in current file.`);
    }
  }, [
    viewRef,
    options,
    tabs,
    activeTabId,
    setWorkspaceResults,
    setActiveTabType,
    setStatusMessage,
  ]);

  const runMultiTabSearch = useCallback(
    (applyFilters: boolean) => {
      if (!options.findText) return;
      const results: WorkspaceMatchResult[] = [];
      let total = 0;

      for (const t of tabs) {
        if (
          applyFilters &&
          !matchesFileFilters(
            t.name,
            options.tabFilters,
            options.excludeFilters,
          )
        ) {
          continue;
        }
        const matches = findAllMatchesInText(
          t.content,
          options.findText,
          options,
        );
        if (matches.length > 0) {
          results.push({
            tabId: t.id,
            tabName: t.name,
            matches,
          });
          total += matches.length;
        }
      }

      setWorkspaceResults(results);
      setActiveTabType("workspace");
      if (total === 0) {
        setStatusMessage("No matches found across matching open tabs.");
      } else {
        setStatusMessage(
          `Found ${total} match(es) across ${results.length} tab(s).`,
        );
      }
    },
    [options, tabs, setWorkspaceResults, setActiveTabType, setStatusMessage],
  );

  const handleFindAllInOpen = useCallback(
    () => runMultiTabSearch(false),
    [runMultiTabSearch],
  );

  const handleSearchWorkspace = useCallback(
    () => runMultiTabSearch(true),
    [runMultiTabSearch],
  );

  const handleClearWorkspaceResults = useCallback(() => {
    setWorkspaceResults([]);
    setStatusMessage("Search results cleared.");
  }, [setWorkspaceResults, setStatusMessage]);

  const handleReplaceOnce = useCallback(
    (actionOpts?: FindActionOptions) => {
      if (!viewRef.current || !options.findText) return;
      const success = replaceInEditor(
        viewRef.current,
        options.findText,
        options.replaceText,
        { ...options, focusEditor: actionOpts?.focusEditor ?? true },
      );
      if (success) {
        setStatusMessage("Replaced 1 occurrence.");
        syncStatsForView();
      } else {
        setStatusMessage("No match to replace.");
      }
    },
    [viewRef, options, setStatusMessage, syncStatsForView],
  );

  const handleReplaceAll = useCallback(() => {
    if (!viewRef.current || !options.findText) return;
    const count = replaceAllInEditor(
      viewRef.current,
      options.findText,
      options.replaceText,
      options,
    );
    setStatusMessage(
      count > 0 ? `Replaced ${count} occurrences.` : "No matches found.",
    );
    syncStatsForView();
  }, [viewRef, options, setStatusMessage, syncStatsForView]);

  const handleReplaceAllInOpenDocs = useCallback(() => {
    if (!options.findText) return;
    const regex = buildSearchRegex(options.findText, {
      ...options,
      global: true,
    });
    if (!regex) {
      setStatusMessage("Invalid search pattern.");
      return;
    }

    const finalReplacement =
      options.searchMode === "extended"
        ? unescapeExtended(options.replaceText)
        : options.replaceText;

    let totalReplaced = 0;
    let docsModified = 0;

    for (const t of tabs) {
      const matches = findAllMatchesInText(
        t.content,
        options.findText,
        options,
      );
      if (matches.length > 0) {
        regex.lastIndex = 0;
        const newContent = t.content.replace(regex, finalReplacement);
        updateTabContent(t.id, newContent);
        totalReplaced += matches.length;
        docsModified++;
      }
    }

    setStatusMessage(
      totalReplaced > 0
        ? `Replaced ${totalReplaced} occurrence(s) across ${docsModified} document(s).`
        : "No matches found across open tabs.",
    );
  }, [options, tabs, updateTabContent, setStatusMessage]);

  const handleMarkAll = useCallback(() => {
    if (!viewRef.current || !options.findText) return;
    const result = markAllInEditor(viewRef.current, options.findText, options);
    setMarks(result.count, result.matchedLines);
    setStatusMessage(`Marked ${result.count} occurrence(s).`);
  }, [viewRef, options, setMarks, setStatusMessage]);

  const handleClearMarks = useCallback(() => {
    if (viewRef.current) {
      clearAllMarksInEditor(viewRef.current);
    }
    setMarks(0, []);
    setStatusMessage("All marks cleared.");
  }, [viewRef, setMarks, setStatusMessage]);

  const handleCopyMarkedText = useCallback(() => {
    if (markedLines.length === 0) {
      setStatusMessage("No marked text to copy.");
      return;
    }
    navigator.clipboard.writeText(markedLines.join("\n"));
    setStatusMessage(`Copied ${markedLines.length} marked lines to clipboard.`);
  }, [markedLines, setStatusMessage]);

  const handleSelectWorkspaceResult = useCallback(
    (tabId: string, _line: number, from: number, to: number) => {
      setActiveTab(tabId);
      setTimeout(() => {
        if (viewRef.current) {
          viewRef.current.dispatch({
            selection: { anchor: from, head: to },
            scrollIntoView: true,
          });
          viewRef.current.focus();
        }
      }, 50);
    },
    [setActiveTab, viewRef],
  );

  return {
    isSearching,
    tabs,
    activeTab,
    options,
    showReplaceRow,
    statusMessage,
    matchIndex,
    matchTotal,
    hasInvalidRegex,
    markedCount,
    workspaceResults,
    setActiveTabType,
    setOptions,
    patchOptions,
    setShowReplaceRow,
    toggleReplaceRow,
    setStatusMessage,
    handleClose,
    handleFindNext,
    handleFindPrev,
    handleCount,
    handleFindAllInCurrent,
    handleFindAllInOpen,
    handleSearchWorkspace,
    handleClearWorkspaceResults,
    handleReplaceOnce,
    handleReplaceAll,
    handleReplaceAllInOpenDocs,
    handleMarkAll,
    handleClearMarks,
    handleCopyMarkedText,
    handleSelectWorkspaceResult,
  };
}
