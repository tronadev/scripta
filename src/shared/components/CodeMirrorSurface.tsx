import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { EditorState, Compartment, type Extension } from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers as lineNumbersExt,
  highlightActiveLine,
  highlightActiveLineGutter,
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

export interface CodeMirrorSurfaceProps {
  value: string;
  onChange?: (value: string) => void;
  languageExtension?: Extension;
  themeMode?: "dark" | "light" | "system";
  fontSize?: number;
  lineWrapping?: boolean;
  showLineNumbers?: boolean;
  readOnly?: boolean;
  className?: string;
}

/**
 * Reusable lightweight CodeMirror 6 surface with per-instance compartments
 * and reactive system theme support. Intended for embedded editors such as
 * ScriptEditor, FunctionEditor, and JSON inspectors.
 */
export const CodeMirrorSurface: React.FC<CodeMirrorSurfaceProps> = ({
  value,
  onChange,
  languageExtension = [],
  themeMode = "dark",
  fontSize = 13,
  lineWrapping = false,
  showLineNumbers = true,
  readOnly = false,
  className = "h-full w-full overflow-hidden",
}) => {
  const [compartments] = useState(() => ({
    language: new Compartment(),
    theme: new Compartment(),
    fontSize: new Compartment(),
    wrapping: new Compartment(),
    lineNumbers: new Compartment(),
    editable: new Compartment(),
  }));

  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const lastValueRef = useRef<string>(value);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const systemPrefersDark = useSyncExternalStore(
    subscribeSystemTheme,
    getSystemPrefersDark,
    () => false,
  );
  const isDarkMode =
    themeMode === "dark" || (themeMode === "system" && systemPrefersDark);

  useEffect(() => {
    if (!containerRef.current) return;

    const baseTheme = EditorView.theme({
      "&": { height: "100%", fontSize: `${fontSize}px` },
      ".cm-scroller": { fontFamily: "var(--font-mono)" },
      ".cm-content": { fontSize: `${fontSize}px` },
      ".cm-gutters": { fontSize: `${fontSize}px` },
    });

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        const nextDoc = update.state.doc.toString();
        lastValueRef.current = nextDoc;
        onChangeRef.current?.(nextDoc);
      }
    });

    const state = EditorState.create({
      doc: lastValueRef.current,
      extensions: [
        compartments.lineNumbers.of(
          showLineNumbers ? [lineNumbersExt(), highlightActiveLineGutter()] : [],
        ),
        highlightActiveLine(),
        history(),
        foldGutter(),
        bracketMatching(),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
        compartments.language.of(languageExtension),
        compartments.theme.of(isDarkMode ? oneDark : []),
        compartments.fontSize.of(baseTheme),
        compartments.wrapping.of(lineWrapping ? EditorView.lineWrapping : []),
        compartments.editable.of(EditorView.editable.of(!readOnly)),
        updateListener,
      ],
    });

    const view = new EditorView({ state, parent: containerRef.current });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compartments]);

  useEffect(() => {
    if (!viewRef.current || value === lastValueRef.current) return;
    lastValueRef.current = value;
    const currentDoc = viewRef.current.state.doc.toString();
    if (value !== currentDoc) {
      viewRef.current.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: value },
      });
    }
  }, [value]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.language.reconfigure(languageExtension),
    });
  }, [compartments, languageExtension]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.theme.reconfigure(isDarkMode ? oneDark : []),
    });
  }, [compartments, isDarkMode]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.fontSize.reconfigure(
        EditorView.theme({
          "&": { height: "100%", fontSize: `${fontSize}px` },
          ".cm-scroller": { fontFamily: "var(--font-mono)" },
          ".cm-content": { fontSize: `${fontSize}px` },
          ".cm-gutters": { fontSize: `${fontSize}px` },
        }),
      ),
    });
  }, [compartments, fontSize]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.wrapping.reconfigure(
        lineWrapping ? EditorView.lineWrapping : [],
      ),
    });
  }, [compartments, lineWrapping]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.lineNumbers.reconfigure(
        showLineNumbers ? [lineNumbersExt(), highlightActiveLineGutter()] : [],
      ),
    });
  }, [compartments, showLineNumbers]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.editable.reconfigure(
        EditorView.editable.of(!readOnly),
      ),
    });
  }, [compartments, readOnly]);

  return <div ref={containerRef} className={className} />;
};
