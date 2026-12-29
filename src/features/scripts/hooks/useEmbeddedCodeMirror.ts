import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  EditorState,
  Compartment,
  Prec,
  type Extension,
} from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  tooltips,
} from "@codemirror/view";
import { getCodeMirrorTooltipPortal } from "../../../shared/utils/cmTooltipPortal";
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
import {
  acceptCompletion,
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
  type CompletionSource,
} from "@codemirror/autocomplete";
import { oneDark } from "@codemirror/theme-one-dark";

const subscribeSystemTheme = (callback: () => void): (() => void) => {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return () => {};
  }
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
};

const getSystemPrefersDark = (): boolean =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
    : false;

export interface UseEmbeddedCodeMirrorOptions {
  initialDoc: string;
  languageExtension: Extension;
  themeMode: "dark" | "light" | "system";
  readOnly?: boolean;
  onDocChange?: (doc: string) => void;
  completionSources?: readonly CompletionSource[];
  enableCloseBrackets?: boolean;
}

/**
 * Reusable hook creating a CodeMirror 6 EditorView with per-instance
 * compartments and reactive theme/word-wrap reconfiguration.
 * Eliminates duplicated CM6 setup and singleton compartment collisions
 * across ScriptEditor and FunctionEditor.
 */
export function useEmbeddedCodeMirror({
  initialDoc,
  languageExtension,
  themeMode,
  readOnly = false,
  onDocChange,
  completionSources,
  enableCloseBrackets = true,
}: UseEmbeddedCodeMirrorOptions) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onDocChangeRef = useRef(onDocChange);
  const [compartments] = useState(() => ({
    theme: new Compartment(),
    wordWrap: new Compartment(),
    editable: new Compartment(),
  }));

  useEffect(() => {
    onDocChangeRef.current = onDocChange;
  }, [onDocChange]);

  const systemPrefersDark = useSyncExternalStore(
    subscribeSystemTheme,
    getSystemPrefersDark,
    () => false,
  );
  const isDark =
    themeMode === "dark" || (themeMode === "system" && systemPrefersDark);

  useEffect(() => {
    if (!containerRef.current) return;

    const baseTheme = EditorView.theme({
      "&": {
        height: "100%",
        fontSize: "13px",
        backgroundColor: "var(--bg-editor)",
      },
      ".cm-scroller": {
        overflow: "auto",
        fontFamily: "var(--font-mono, monospace)",
      },
      ".cm-content": { padding: "8px 0" },
      "&.cm-focused": { outline: "none" },
    });

    const extensions: Extension[] = [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightActiveLine(),
      history(),
      foldGutter(),
      bracketMatching(),
      syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
      languageExtension,
      tooltips({
        parent: getCodeMirrorTooltipPortal("modal"),
        position: "fixed",
      }),
      autocompletion({
        activateOnTyping: true,
        icons: true,
        maxRenderedOptions: 40,
      }),
      ...(completionSources && completionSources.length > 0
        ? [
            EditorState.languageData.of(() =>
              completionSources.map((autocomplete) => ({ autocomplete })),
            ),
          ]
        : []),
      ...(enableCloseBrackets ? [closeBrackets()] : []),
      baseTheme,
      compartments.theme.of(isDark ? oneDark : []),
      compartments.wordWrap.of([]),
      compartments.editable.of(EditorView.editable.of(!readOnly)),
      Prec.high(keymap.of([{ key: "Tab", run: acceptCompletion }])),
      keymap.of([
        ...completionKeymap,
        ...(enableCloseBrackets ? closeBracketsKeymap : []),
        ...defaultKeymap,
        ...historyKeymap,
        indentWithTab,
      ]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          onDocChangeRef.current?.(update.state.doc.toString());
        }
      }),
    ];

    const view = new EditorView({
      state: EditorState.create({ doc: initialDoc, extensions }),
      parent: containerRef.current,
    });

    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compartments]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.theme.reconfigure(isDark ? oneDark : []),
    });
  }, [compartments, isDark]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.editable.reconfigure(
        EditorView.editable.of(!readOnly),
      ),
    });
  }, [compartments, readOnly]);

  const setWordWrap = (enabled: boolean) => {
    viewRef.current?.dispatch({
      effects: compartments.wordWrap.reconfigure(
        enabled ? EditorView.lineWrapping : [],
      ),
    });
  };

  return { containerRef, viewRef, setWordWrap };
}
