import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { EditorState, Compartment, type Extension } from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightWhitespace,
  highlightTrailingWhitespace,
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
import { useEditorView } from "../context/useEditorView";
import * as cmd from "../../../core/utils/editorCommands";
import { searchMarksField } from "../services/searchService";
import {
  bookmarkStateField,
  bookmarkGutter,
  setBookmarksEffect,
  toggleBookmarkEffect,
  clearBookmarksEffect,
  getBookmarkLineNumbers,
} from "../services/bookmarkExtension";

interface CodeEditorProps {
  tabId: string;
  initialContent: string;
  content?: string;
  language: SupportedLanguage;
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

const languageExtensionCache = new Map<SupportedLanguage, Extension>();

async function loadLanguageExtension(
  lang: SupportedLanguage,
): Promise<Extension> {
  const cached = languageExtensionCache.get(lang);
  if (cached) return cached;

  let ext: Extension = [];
  switch (lang) {
    case "javascript": {
      const { javascript } = await import("@codemirror/lang-javascript");
      ext = javascript({ jsx: true, typescript: false });
      break;
    }
    case "typescript": {
      const { javascript } = await import("@codemirror/lang-javascript");
      ext = javascript({ jsx: true, typescript: true });
      break;
    }
    case "markdown": {
      const { markdown } = await import("@codemirror/lang-markdown");
      ext = markdown();
      break;
    }
    case "html":
    case "svg":
    case "xml": {
      const { html } = await import("@codemirror/lang-html");
      ext = html();
      break;
    }
    case "css": {
      const { css } = await import("@codemirror/lang-css");
      ext = css();
      break;
    }
    case "json": {
      const { json } = await import("@codemirror/lang-json");
      ext = json();
      break;
    }
    case "python": {
      const { python } = await import("@codemirror/lang-python");
      ext = python();
      break;
    }
    case "latex": {
      const [{ StreamLanguage }, { stex }] = await Promise.all([
        import("@codemirror/language"),
        import("@codemirror/legacy-modes/mode/stex"),
      ]);
      ext = StreamLanguage.define(stex);
      break;
    }
    case "csv":
    default:
      ext = [];
      break;
  }

  languageExtensionCache.set(lang, ext);
  return ext;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  tabId,
  initialContent,
  content,
  language,
}) => {
  const [compartments] = useState(() => ({
    language: new Compartment(),
    theme: new Compartment(),
    fontSize: new Compartment(),
    wrapping: new Compartment(),
    lineNumbers: new Compartment(),
    whitespace: new Compartment(),
    editable: new Compartment(),
  }));

  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const syncContentTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const lastSyncedContentRef = useRef<string>(initialContent);
  const { setView } = useEditorView();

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
  const saveCurrentTab = useEditorStore((s) => s.saveCurrentTab);
  const openFileAction = useEditorStore((s) => s.openFileAction);
  const toggleSearch = useEditorStore((s) => s.toggleSearch);
  const createTab = useEditorStore((s) => s.createTab);

  const themeMode = useEditorStore((s) => s.settings.theme);
  const fontSize = useEditorStore((s) => s.settings.fontSize);
  const lineWrapping = useEditorStore((s) => s.settings.lineWrapping);
  const showLineNumbers = useEditorStore((s) => s.settings.showLineNumbers);
  const showWhitespace = useEditorStore((s) => s.settings.showWhitespace);

  const systemPrefersDark = useSyncExternalStore(
    subscribeSystemTheme,
    getSystemPrefersDark,
    () => false,
  );
  const isDarkMode =
    themeMode === "dark" || (themeMode === "system" && systemPrefersDark);

  useEffect(() => {
    if (!containerRef.current) return;

    // Custom hotkey listener in editor
    const customShortcuts = keymap.of([
      {
        key: "Mod-s",
        run: () => {
          flushDoc();
          saveCurrentTab();
          return true;
        },
      },
      {
        key: "Mod-o",
        run: () => {
          openFileAction();
          return true;
        },
      },
      {
        key: "Mod-f",
        run: () => {
          toggleSearch(true);
          return true;
        },
      },
      {
        key: "Mod-n",
        run: () => {
          createTab();
          return true;
        },
      },
      { key: "Alt-d", run: cmd.duplicateLine },
      { key: "Alt-Shift-l", run: cmd.deleteLine },
      { key: "Alt-ArrowUp", run: cmd.cmMoveLineUp },
      { key: "Alt-ArrowDown", run: cmd.cmMoveLineDown },
      { key: "Alt-j", run: cmd.joinLines },
      { key: "Alt-/", run: cmd.cmToggleComment },
      { key: "Alt-Shift-/", run: cmd.cmToggleBlockComment },
      { key: "Alt-Shift-u", run: cmd.toUpperCase },
      { key: "Alt-u", run: cmd.toLowerCase },
      indentWithTab,
    ]);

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
          update.state.field(bookmarkStateField, false)?.size)
      ) {
        const currentBookmarkLines = getBookmarkLineNumbers(update.state);
        updateTabBookmarks(tabId, currentBookmarkLines);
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
        compartments.language.of(languageExtensionCache.get(language) ?? []),
        compartments.theme.of(isDarkMode ? oneDark : []),
        compartments.fontSize.of(baseTheme),
        compartments.wrapping.of(lineWrapping ? EditorView.lineWrapping : []),
        compartments.whitespace.of(
          showWhitespace
            ? [highlightWhitespace(), highlightTrailingWhitespace()]
            : [],
        ),
        compartments.editable.of(EditorView.editable.of(!isLocked)),
        searchMarksField,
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
    if (activeTab?.bookmarks && activeTab.bookmarks.length > 0) {
      view.dispatch({
        effects: setBookmarksEffect.of(activeTab.bookmarks),
      });
    }

    viewRef.current = view;
    setView(view);
    useEditorStore.setState({ flushCurrentTabContent: flushDoc });

    return () => {
      useEditorStore.setState({ flushCurrentTabContent: undefined });
      flushDoc();
      view.destroy();
      viewRef.current = null;
      setView(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabId]); // Re-create view only when active tab changes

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

  // Sync external content changes (e.g. Find & Replace, external reloads, direct store updates)
  useEffect(() => {
    if (content !== undefined && viewRef.current) {
      if (content !== lastSyncedContentRef.current) {
        lastSyncedContentRef.current = content;
        const currentDoc = viewRef.current.state.doc.toString();
        if (content !== currentDoc) {
          viewRef.current.dispatch({
            changes: { from: 0, to: currentDoc.length, insert: content },
          });
        }
      }
    }
  }, [content]);

  // Update language dynamically without recreating state
  useEffect(() => {
    let isCancelled = false;
    void loadLanguageExtension(language).then((ext) => {
      if (!isCancelled && viewRef.current) {
        viewRef.current.dispatch({
          effects: compartments.language.reconfigure(ext),
        });
      }
    });
    return () => {
      isCancelled = true;
    };
  }, [compartments, language]);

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

  return (
    <div
      ref={containerRef}
      style={{ fontSize: `${fontSize}px` }}
      className="h-full w-full overflow-hidden"
    />
  );
};
