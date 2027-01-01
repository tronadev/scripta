import { RangeSetBuilder, type Extension } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";

const MATH_DELIM_DECO = Decoration.mark({ class: "cm-md-math-delim" });
const MATH_CMD_DECO = Decoration.mark({ class: "cm-md-math-cmd" });
const MATH_EXPR_DECO = Decoration.mark({ class: "cm-md-math-expr" });

const INLINE_CODE_OR_MATH_RE =
  /(`+)[^`\n]*?\1|(?<![\\$])\$(?!\$|\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$(?!\d)/g;
const LATEX_CMD_RE = /\\[A-Za-z]+/g;

export interface MathSpan {
  from: number;
  to: number;
  delimLen: number;
}

/**
 * Finds inline `$...$` and display `$$...$$` math spans while skipping fenced
 * code blocks (` ``` ` / `~~~`) and inline backtick code spans.
 */
export function findMarkdownMathSpans(text: string): MathSpan[] {
  const spans: MathSpan[] = [];
  const len = text.length;
  let pos = 0;
  let inFence: { char: string; count: number } | null = null;

  while (pos < len) {
    const lineEndIdx = text.indexOf("\n", pos);
    const lineEnd = lineEndIdx === -1 ? len : lineEndIdx;
    const line = text.slice(pos, lineEnd);

    // Track fenced code blocks
    const fenceMatch = /^[ \t]*(`{3,}|~{3,})/.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!inFence) {
        inFence = { char: marker[0], count: marker.length };
      } else if (
        marker[0] === inFence.char &&
        marker.length >= inFence.count &&
        line.slice(fenceMatch[0].length).trim() === ""
      ) {
        inFence = null;
      }
      pos = lineEndIdx === -1 ? len : lineEndIdx + 1;
      continue;
    }

    if (inFence) {
      pos = lineEndIdx === -1 ? len : lineEndIdx + 1;
      continue;
    }

    // Block math `$$ ... $$` (single-line or multi-line)
    const trimmedStart = line.trimStart();
    if (trimmedStart.startsWith("$$")) {
      const openIdx = pos + (line.length - trimmedStart.length);
      const closeIdx = text.indexOf("$$", openIdx + 2);
      if (closeIdx !== -1) {
        spans.push({ from: openIdx, to: closeIdx + 2, delimLen: 2 });
        const afterCloseLineEnd = text.indexOf("\n", closeIdx + 2);
        pos = afterCloseLineEnd === -1 ? len : afterCloseLineEnd + 1;
        continue;
      }
    }

    // Inline math `$...$` on non-fenced lines, skipping backtick spans
    INLINE_CODE_OR_MATH_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = INLINE_CODE_OR_MATH_RE.exec(line)) !== null) {
      if (match[1]) continue; // inline code span
      spans.push({
        from: pos + match.index,
        to: pos + match.index + match[0].length,
        delimLen: 1,
      });
    }

    pos = lineEndIdx === -1 ? len : lineEndIdx + 1;
  }

  return spans;
}

function buildMathDecorations(view: EditorView): DecorationSet {
  const { doc } = view.state;
  const text = doc.toString();
  const spans = findMarkdownMathSpans(text);
  if (spans.length === 0) return Decoration.none;

  const builder = new RangeSetBuilder<Decoration>();

  for (const span of spans) {
    const innerFrom = span.from + span.delimLen;
    const innerTo = span.to - span.delimLen;

    // Opening delimiter
    builder.add(span.from, innerFrom, MATH_DELIM_DECO);

    // Highlight LaTeX commands inside math while tinting the rest softly
    if (innerTo > innerFrom) {
      const inner = text.slice(innerFrom, innerTo);
      LATEX_CMD_RE.lastIndex = 0;
      let cursor = 0;
      let m: RegExpExecArray | null;
      while ((m = LATEX_CMD_RE.exec(inner)) !== null) {
        if (m.index > cursor) {
          builder.add(innerFrom + cursor, innerFrom + m.index, MATH_EXPR_DECO);
        }
        builder.add(
          innerFrom + m.index,
          innerFrom + m.index + m[0].length,
          MATH_CMD_DECO,
        );
        cursor = m.index + m[0].length;
      }
      if (cursor < inner.length) {
        builder.add(innerFrom + cursor, innerTo, MATH_EXPR_DECO);
      }
    }

    // Closing delimiter
    builder.add(innerTo, span.to, MATH_DELIM_DECO);
  }

  return builder.finish();
}

const mathHighlightPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = buildMathDecorations(view);
    }
    update(update: ViewUpdate) {
      if (update.docChanged) {
        this.decorations = buildMathDecorations(update.view);
      }
    }
  },
  {
    decorations: (v) => v.decorations,
  },
);

const mathHighlightTheme = EditorView.theme({
  ".cm-md-math-delim": {
    color: "var(--accent-yellow)",
    fontWeight: "600",
  },
  ".cm-md-math-cmd": {
    color: "var(--accent-blue)",
  },
  ".cm-md-math-expr": {
    color: "var(--accent-hover)",
  },
});

/**
 * Lazy CodeMirror 6 extension that highlights inline `$...$` and display
 * `$$...$$` LaTeX math expressions inside Markdown documents.
 */
export const markdownMathHighlight: Extension = [
  mathHighlightPlugin,
  mathHighlightTheme,
];
