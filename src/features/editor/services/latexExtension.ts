import { EditorSelection, EditorState, type Extension, type StateCommand } from "@codemirror/state";
import { keymap, type KeyBinding } from "@codemirror/view";
import { StreamLanguage, foldService } from "@codemirror/language";
import { stex } from "@codemirror/legacy-modes/mode/stex";
import { latexCompletionSource } from "./latexCompletionSource";

function toggleLatexWrap(prefix: string, suffix: string): StateCommand {
  const preLen = prefix.length;
  const sufLen = suffix.length;
  return ({ state, dispatch }) => {
    const changes = state.changeByRange((range) => {
      const { from, to } = range;
      const selected = state.sliceDoc(from, to);

      if (
        !range.empty &&
        selected.length >= preLen + sufLen &&
        selected.startsWith(prefix) &&
        selected.endsWith(suffix)
      ) {
        const inner = selected.slice(preLen, selected.length - sufLen);
        return {
          changes: { from, to, insert: inner },
          range: EditorSelection.range(from, from + inner.length),
        };
      }

      const before = state.sliceDoc(Math.max(0, from - preLen), from);
      const after = state.sliceDoc(to, Math.min(state.doc.length, to + sufLen));
      if (before === prefix && after === suffix) {
        return {
          changes: [
            { from: from - preLen, to: from, insert: "" },
            { from: to, to: to + sufLen, insert: "" },
          ],
          range: EditorSelection.range(from - preLen, to - preLen),
        };
      }

      return {
        changes: { from, to, insert: `${prefix}${selected}${suffix}` },
        range: range.empty
          ? EditorSelection.cursor(from + preLen)
          : EditorSelection.range(from + preLen, to + preLen),
      };
    });

    dispatch(state.update(changes, { scrollIntoView: true, userEvent: "input" }));
    return true;
  };
}

const SECTION_LEVEL: Readonly<Record<string, number>> = {
  section: 1,
  subsection: 2,
  subsubsection: 3,
};

/**
 * Provides code folding for matching `\begin{env}...\end{env}` blocks
 * and `\section`/`\subsection`/`\subsubsection` hierarchies.
 */
export function latexFoldRange(
  state: EditorState,
  lineStart: number,
  lineEnd: number,
): { from: number; to: number } | null {
  const doc = state.doc;
  const lineText = doc.sliceString(lineStart, lineEnd);

  // 1. \begin{env} ... \end{env}
  const beginMatch = /\\begin\{([^}]+)\}/.exec(lineText);
  if (beginMatch) {
    const envName = beginMatch[1].trim();
    const escaped = envName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const tokenRe = new RegExp(`\\\\(begin|end)\\{${escaped}\\}`, "g");
    const startLineNum = doc.lineAt(lineStart).number;
    let depth = 1;

    for (let n = startLineNum + 1; n <= doc.lines; n++) {
      const nextLine = doc.line(n);
      let m: RegExpExecArray | null;
      tokenRe.lastIndex = 0;
      while ((m = tokenRe.exec(nextLine.text)) !== null) {
        if (m[1] === "begin") depth++;
        else depth--;
        if (depth === 0) {
          if (n > startLineNum) {
            return { from: lineEnd, to: nextLine.from - 1 };
          }
          return null;
        }
      }
    }
    return null;
  }

  // 2. \section / \subsection / \subsubsection folding
  const secMatch = /^\\(section|subsection|subsubsection)\*?\{/.exec(
    lineText.trimStart(),
  );
  if (secMatch) {
    const currentLevel = SECTION_LEVEL[secMatch[1]];
    const startLineNum = doc.lineAt(lineStart).number;
    let lastNonEmptyEnd = lineEnd;

    for (let n = startLineNum + 1; n <= doc.lines; n++) {
      const nextLine = doc.line(n);
      const trimmed = nextLine.text.trimStart();
      if (trimmed.startsWith("\\end{document}")) {
        return lastNonEmptyEnd > lineEnd ? { from: lineEnd, to: lastNonEmptyEnd } : null;
      }
      const nextSec = /^\\(section|subsection|subsubsection)\*?\{/.exec(trimmed);
      if (nextSec && SECTION_LEVEL[nextSec[1]] <= currentLevel) {
        return lastNonEmptyEnd > lineEnd ? { from: lineEnd, to: lastNonEmptyEnd } : null;
      }
      if (trimmed.length > 0) {
        lastNonEmptyEnd = nextLine.to;
      }
    }
    return lastNonEmptyEnd > lineEnd ? { from: lineEnd, to: lastNonEmptyEnd } : null;
  }

  return null;
}

const latexFormattingBindings: readonly KeyBinding[] = [
  { key: "Mod-b", run: toggleLatexWrap("\\textbf{", "}"), preventDefault: true },
  { key: "Mod-i", run: toggleLatexWrap("\\textit{", "}"), preventDefault: true },
  { key: "Mod-`", run: toggleLatexWrap("\\texttt{", "}"), preventDefault: true },
  { key: "Mod-Shift-e", run: toggleLatexWrap("$", "$"), preventDefault: true },
];

/**
 * Lazy-loaded CodeMirror 6 extension bundle for standalone `.tex` tabs:
 * - stex syntax highlighting
 * - Context-aware LaTeX autocomplete (math/text/env/label ref)
 * - Folding for `\begin{...}...\end{...}` and section blocks
 * - Quick formatting shortcuts (`Mod-b`, `Mod-i`, `Mod-\``, `Mod-Shift-e`)
 */
export function latexExtension(): Extension {
  return [
    StreamLanguage.define(stex),
    EditorState.languageData.of(() => [{ autocomplete: latexCompletionSource }]),
    foldService.of(latexFoldRange),
    keymap.of(latexFormattingBindings),
  ];
}
