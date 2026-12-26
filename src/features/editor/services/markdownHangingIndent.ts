import { RangeSetBuilder } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";

const MARKDOWN_LIST_PREFIX_RE = /^(\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)/;
const MAX_HANGING_INDENT_CH = 24;

/**
 * Returns the visual hanging indent (in monospace `ch` units) for a Markdown
 * list line, or `0` if the line is not a list item.
 */
export function getMarkdownListHangingIndent(lineText: string): number {
  const match = MARKDOWN_LIST_PREFIX_RE.exec(lineText);
  if (!match) return 0;

  let width = 0;
  for (const ch of match[1]) {
    width += ch === "\t" ? 2 : 1;
  }
  return Math.min(width, MAX_HANGING_INDENT_CH);
}

function buildHangingIndentDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const { doc } = view.state;
  const seenLines = new Set<number>();

  for (const { from, to } of view.visibleRanges) {
    let pos = from;
    while (pos <= to) {
      const line = doc.lineAt(pos);
      if (!seenLines.has(line.number)) {
        seenLines.add(line.number);
        const indent = getMarkdownListHangingIndent(line.text);
        if (indent > 0) {
          builder.add(
            line.from,
            line.from,
            Decoration.line({
              attributes: {
                // Preserve CodeMirror's default 6px left line padding.
                style: `padding-left: calc(${indent}ch + 6px); text-indent: -${indent}ch;`,
              },
            }),
          );
        }
      }
      if (line.to >= to) break;
      pos = line.to + 1;
    }
  }

  return builder.finish();
}

/**
 * CodeMirror 6 extension that applies hanging indent to soft-wrapped Markdown
 * list items so wrapped lines align beneath the item text instead of the bullet.
 */
export const markdownHangingIndent = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = buildHangingIndentDecorations(view);
    }

    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = buildHangingIndentDecorations(update.view);
      }
    }
  },
  {
    decorations: (plugin) => plugin.decorations,
  },
);
