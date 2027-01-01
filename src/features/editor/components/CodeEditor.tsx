import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { EditorState, Compartment } from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightWhitespace,
  highlightTrailingWhitespace,
  tooltips,
} from "@codemirror/view";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  bracketMatching,
  foldGutter,
  syntaxHighlighting,
  defaultHighlightStyle,
} from "@codemirror/language";
import { oneDark } from "@codemirror/theme-one-dark";

import type { SupportedLanguage } from "../../../core/types/file.types";
import { useEditorStore } from "../../tabs/store";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { useEditorView } from "../context/useEditorView";
import { createCodeMirrorBridge } from "../bridge/codeMirrorBridge";
import {
  DEFAULT_EDITOR_PANE_ID,
  type EditorPaneId,
} from "../bridge/types";
import {
  searchMarksField,
  liveSearchHighlightField,
} from "../services/searchService";
import {
  bookmarkStateField,
  bookmarkGutter,
  setBookmarksEffect,
  toggleBookmarkEffect,
  clearBookmarksEffect,
  getBookmarkLineNumbers,
  areBookmarkArraysEqual,
  normalizeBookmarkLines,
} from "../services/bookmarkExtension";
import { buildEditorAutocompleteExtension } from "../services/editorCompletionSources";

interface CodeEditorProps {
  tabId: string;
  initialContent: string;
  content?: string;
  language: SupportedLanguage;
  paneId?: EditorPaneId;
}

const subscribeSystemTheme = (callback: () => void): (() => void) => {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return () => {};
  }
  const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
};

const getSystemPrefersDark = (): boolean =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
    : false;

import { getCodeMirrorTooltipPortal } from "../../../shared/utils/cmTooltipPortal";
import {
  getCachedLanguageCodeMirrorExtension,
  isLanguageExtensionConfigurable,
  loadLanguageCodeMirrorExtension,
  type LanguageExtensionOptions,
} from "../../../core/languages/languageRegistry";

export const CodeEditor: React.FC<CodeEditorProps> = ({
  tabId,
  initialContent,
  content,
  language,
  paneId = DEFAULT_EDITOR_PANE_ID,
}) => {
  const [compartments] = useState(() => ({
    language: new Compartment(),
    theme: new Compartment(),
    fontSize: new Compartment(),
    wrapping: new Compartment(),
    lineNumbers: new Compartment(),
    whitespace: new Compartment(),
    editable: new Compartment(),
    autocomplete: new Compartment(),
  }));

  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const syncContentTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const lastSyncedContentRef = useRef<string>(initialContent);
  const lastSyncedBookmarksRef = useRef<number[]>([]);
  const { registerPane, unregisterPane, setActivePane } = useEditorView();

  const flushDoc = () => {
    if (syncContentTimeoutRef.current) {
      clearTimeout(syncContentTimeoutRef.current);
      syncContentTimeoutRef.current = null;
    }
    if (viewRef.current) {
      const currentDoc = viewRef.current.state.doc.toString();
      if (currentDoc !== lastSyncedContentRef.current) {
        lastSyncedContentRef.current = currentDoc;
        updateTabContent(tabId, currentDoc);
      }
    }
  };

  const activeTab = useEditorStore((s) => s.tabs.find((t) => t.id === tabId));
  const isLocked = Boolean(activeTab?.isLocked);

  const updateTabContent = useEditorStore((s) => s.updateTabContent);
  const updateCursorPos = useEditorStore((s) => s.updateCursorPos);
  const updateTabBookmarks = useEditorStore((s) => s.updateTabBookmarks);

  const themeMode = useSettingsStore((s) => s.settings.theme);
  const fontSize = useSettingsStore((s) => s.settings.fontSize);
  const lineWrapping = useSettingsStore((s) => s.settings.lineWrapping);
  const showLineNumbers = useSettingsStore((s) => s.settings.showLineNumbers);
  const showWhitespace = useSettingsStore((s) => s.settings.showWhitespace);
  const autocompleteMode = useSettingsStore(
    (s) => s.settings.autocompleteMode ?? "smart",
  );
  const csvRainbowColors = useSettingsStore(
    (s) => s.settings.csvRainbowColors ?? true,
  );
  const csvColumnTooltip = useSettingsStore(
    (s) => s.settings.csvColumnTooltip ?? true,
  );
  const jsonSyntaxDiagnostics = useSettingsStore(
    (s) => s.settings.jsonSyntaxDiagnostics ?? true,
  );
  const jsonPathTooltip = useSettingsStore(
    (s) => s.settings.jsonPathTooltip ?? true,
  );
  const markdownHangingIndentEnabled = useSettingsStore(
    (s) => s.settings.markdownHangingIndent ?? true,
  );
  const markdownCodeBlockHighlight = useSettingsStore(
    (s) => s.settings.markdownCodeBlockHighlight ?? true,
  );

  const isConfigurableLanguage = isLanguageExtensionConfigurable(language);
  const languageOptions = useMemo<LanguageExtensionOptions | undefined>(() => {
    if (!isConfigurableLanguage) return undefined;
    return {
      csv: {
        rainbowColors: csvRainbowColors,
        columnTooltip: csvColumnTooltip,
      },
      json: {
        syntaxDiagnostics: jsonSyntaxDiagnostics,
        pathTooltip: jsonPathTooltip,
      },
      markdown: {
        hangingIndent: markdownHangingIndentEnabled,
        codeBlockHighlight: markdownCodeBlockHighlight,
        lineWrapping,
      },
    };
  }, [
    isConfigurableLanguage,
    csvRainbowColors,
    csvColumnTooltip,
    jsonSyntaxDiagnostics,
    jsonPathTooltip,
    markdownHangingIndentEnabled,
    markdownCodeBlockHighlight,
    lineWrapping,
  ]);

  const systemPrefersDark = useSyncExternalStore(
    subscribeSystemTheme,
    getSystemPrefersDark,
    () => false,
  );
  const isDarkMode =
    themeMode === "dark" || (themeMode === "system" && systemPrefersDark);

  useEffect(() => {
    if (!containerRef.current) return;

    // Editor-local keymap (application shortcuts are dispatched via global Command Bus)
    const customShortcuts = keymap.of([indentWithTab]);

    // Listener to update content, cursor, and bookmarks
    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        if (syncContentTimeoutRef.current) {
          clearTimeout(syncContentTimeoutRef.current);
        }
        syncContentTimeoutRef.current = setTimeout(() => {
          syncContentTimeoutRef.current = null;
          flushDoc();
        }, 300);
      }

      if (update.selectionSet || update.docChanged) {
        const pos = update.state.selection.main.head;
        const line = update.state.doc.lineAt(pos);
        const col = pos - line.from + 1;
        const selectedChars = Math.abs(
          update.state.selection.main.to - update.state.selection.main.from,
        );
        updateCursorPos(tabId, {
          line: line.number,
          col,
          selectedChars,
          linesCount: update.state.doc.lines,
          charsCount: update.state.doc.length,
        });
      }

      // Sync bookmarks to store when there is an effect or when the document changes
      const hasBookmarkEffects = update.transactions.some((tr) =>
        tr.effects.some(
          (e) =>
            e.is(toggleBookmarkEffect) ||
            e.is(clearBookmarksEffect) ||
            e.is(setBookmarksEffect),
        ),
      );

      if (
        hasBookmarkEffects ||
        (update.docChanged &&
          (update.state.field(bookmarkStateField, false)?.size ||
            lastSyncedBookmarksRef.current.length > 0))
      ) {
        const currentBookmarkLines = getBookmarkLineNumbers(update.state);
        if (
          !areBookmarkArraysEqual(
            lastSyncedBookmarksRef.current,
            currentBookmarkLines,
          )
        ) {
          lastSyncedBookmarksRef.current = currentBookmarkLines;
          updateTabBookmarks(tabId, currentBookmarkLines);
        }
      }
    });

    const baseTheme = EditorView.theme({
      "&": {
        height: "100%",
        fontSize: `${fontSize}px`,
      },
      ".cm-scroller": {
        fontFamily: "var(--font-mono)",
      },
      ".cm-content": {
        fontSize: `${fontSize}px`,
      },
      ".cm-gutters": {
        fontSize: `${fontSize}px`,
      },
    });

    const startState = EditorState.create({
      doc: initialContent,
      extensions: [
        compartments.lineNumbers.of(
          showLineNumbers
            ? [bookmarkGutter, lineNumbers(), highlightActiveLineGutter()]
            : [bookmarkGutter],
        ),
        highlightActiveLine(),
        history(),
        foldGutter(),
        bracketMatching(),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        customShortcuts,
        keymap.of([...defaultKeymap, ...historyKeymap]),
        compartments.language.of(
          getCachedLanguageCodeMirrorExtension(language, languageOptions),
        ),
        compartments.theme.of(isDarkMode ? oneDark : []),
        compartments.fontSize.of(baseTheme),
        compartments.wrapping.of(lineWrapping ? EditorView.lineWrapping : []),
        compartments.whitespace.of(
          showWhitespace
            ? [highlightWhitespace(), highlightTrailingWhitespace()]
            : [],
        ),
        compartments.editable.of(EditorView.editable.of(!isLocked)),
        tooltips({
          parent: getCodeMirrorTooltipPortal("workspace"),
          position: "fixed",
        }),
        compartments.autocomplete.of(
          buildEditorAutocompleteExtension(language, autocompleteMode),
        ),
        searchMarksField,
        liveSearchHighlightField,
        bookmarkStateField,
        updateListener,
        EditorView.domEventHandlers({
          drop(event) {
            // If dropping files from OS, do not let CodeMirror insert raw text at cursor automatically
            if (
              event.dataTransfer &&
              event.dataTransfer.types.includes("Files")
            ) {
              event.preventDefault();
              return true;
            }
            return false;
          },
        }),
      ],
    });

    const view = new EditorView({
      state: startState,
      parent: containerRef.current,
    });

    // Restore bookmarks if tab has bookmarks from session
    const initialBookmarks = normalizeBookmarkLines(activeTab?.bookmarks);
    lastSyncedBookmarksRef.current = initialBookmarks;
    if (initialBookmarks.length > 0) {
      view.dispatch({
        effects: setBookmarksEffect.of(initialBookmarks),
      });
    }

    viewRef.current = view;
    const bridge = createCodeMirrorBridge(paneId, view, flushDoc);
    registerPane(paneId, view, bridge);
    if (paneId === DEFAULT_EDITOR_PANE_ID) {
      useEditorStore.setState({ flushCurrentTabContent: flushDoc });
    }

    const handleFocusIn = () => setActivePane(paneId);
    view.dom.addEventListener("focusin", handleFocusIn);

    return () => {
      view.dom.removeEventListener("focusin", handleFocusIn);
      if (paneId === DEFAULT_EDITOR_PANE_ID) {
        useEditorStore.setState({ flushCurrentTabContent: undefined });
      }
      flushDoc();
      view.destroy();
      viewRef.current = null;
      unregisterPane(paneId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabId, paneId]); // Re-create view only when active tab or pane changes

  // Sync isLocked read-only state dynamically
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: compartments.editable.reconfigure(
          EditorView.editable.of(!isLocked),
        ),
      });
    }
  }, [compartments, isLocked]);

  // Sync external bookmark changes (e.g. another Split Editor pane or preview-only Clear)
  const storeBookmarks = activeTab?.bookmarks;
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const normalizedStore = normalizeBookmarkLines(storeBookmarks);
    const currentLines = getBookmarkLineNumbers(view.state);
    if (!areBookmarkArraysEqual(currentLines, normalizedStore)) {
      lastSyncedBookmarksRef.current = normalizedStore;
      view.dispatch({
        effects: setBookmarksEffect.of(normalizedStore),
      });
    }
  }, [storeBookmarks]);

  // Sync external content changes (e.g. Find & Replace, external reloads, direct store updates)
  useEffect(() => {
    if (content !== undefined && viewRef.current) {
      if (content !== lastSyncedContentRef.current) {
        lastSyncedContentRef.current = content;
        const currentDoc = viewRef.current.state.doc.toString();
        if (content !== currentDoc) {
          const prevLines = getBookmarkLineNumbers(viewRef.current.state);
          viewRef.current.dispatch({
            changes: { from: 0, to: currentDoc.length, insert: content },
            effects:
              prevLines.length > 0 ? [setBookmarksEffect.of(prevLines)] : [],
          });
        }
      }
    }
  }, [content]);

  // Update language and its dynamic options without recreating state
  useEffect(() => {
    let isCancelled = false;
    void loadLanguageCodeMirrorExtension(language, languageOptions).then(
      (ext) => {
        if (!isCancelled && viewRef.current) {
          viewRef.current.dispatch({
            effects: compartments.language.reconfigure(ext),
          });
        }
      },
    );
    return () => {
      isCancelled = true;
    };
  }, [compartments, language, languageOptions]);

  // Update theme dynamically
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: compartments.theme.reconfigure(isDarkMode ? oneDark : []),
      });
    }
  }, [compartments, isDarkMode]);

  // Update font size dynamically
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: compartments.fontSize.reconfigure(
          EditorView.theme({
            "&": { height: "100%", fontSize: `${fontSize}px` },
            ".cm-scroller": { fontFamily: "var(--font-mono)" },
            ".cm-content": { fontSize: `${fontSize}px` },
            ".cm-gutters": { fontSize: `${fontSize}px` },
          }),
        ),
      });
    }
  }, [compartments, fontSize]);

  // Update line wrapping dynamically
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: compartments.wrapping.reconfigure(
          lineWrapping ? EditorView.lineWrapping : [],
        ),
      });
    }
  }, [compartments, lineWrapping]);

  // Update line numbers dynamically
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: compartments.lineNumbers.reconfigure(
          showLineNumbers
            ? [bookmarkGutter, lineNumbers(), highlightActiveLineGutter()]
            : [bookmarkGutter],
        ),
      });
    }
  }, [compartments, showLineNumbers]);

  // Update whitespace highlighting dynamically
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: compartments.whitespace.reconfigure(
          showWhitespace
            ? [highlightWhitespace(), highlightTrailingWhitespace()]
            : [],
        ),
      });
    }
  }, [compartments, showWhitespace]);

  // Update autocompletion dynamically without recreating EditorView
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: compartments.autocomplete.reconfigure(
          buildEditorAutocompleteExtension(language, autocompleteMode),
        ),
      });
    }
  }, [compartments, language, autocompleteMode]);

  return (
    <div
      ref={containerRef}
      style={{ fontSize: `${fontSize}px` }}
      className="h-full w-full overflow-hidden"
    />
  );
};
