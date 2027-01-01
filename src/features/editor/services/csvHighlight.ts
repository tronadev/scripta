import { RangeSetBuilder, type Extension } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  showTooltip,
  type DecorationSet,
  type Tooltip,
  type ViewUpdate,
} from "@codemirror/view";
import type { CsvHighlightOptions } from "../../../core/types/file.types";
import { detectDelimiter } from "../../preview/services/csvParser";
import {
  getColumnAtOffset,
  parseCsvHeaderNames,
  tokenizeCsvLine,
} from "./csvLineTokenizer";

const RAINBOW_COLUMN_COUNT = 6;

const HEADER_LINE_DECO = Decoration.line({ class: "cm-csv-header-line" });
const MISMATCH_LINE_DECO = Decoration.line({ class: "cm-csv-error-line" });
const DELIMITER_DECO = Decoration.mark({ class: "cm-csv-delimiter" });
const UNCLOSED_QUOTE_DECO = Decoration.mark({ class: "cm-csv-unclosed-quote" });

const COLUMN_DECOS = Array.from({ length: RAINBOW_COLUMN_COUNT }, (_, idx) =>
  Decoration.mark({ class: `cm-csv-col-${idx}` }),
);

const HEADER_COLUMN_DECOS = Array.from(
  { length: RAINBOW_COLUMN_COUNT },
  (_, idx) => Decoration.mark({ class: `cm-csv-header cm-csv-col-${idx}` }),
);

function getDocSample(doc: EditorView["state"]["doc"]): string {
  const sampleEnd = Math.min(doc.length, 5000);
  return doc.sliceString(0, sampleEnd);
}

function buildCsvDecorations(
  view: EditorView,
  rainbowColors: boolean,
): DecorationSet {
  const { doc } = view.state;
  if (doc.length === 0) return Decoration.none;

  const delimiter = detectDelimiter(getDocSample(doc));
  const headerLine = doc.line(1);
  const headerTokens = tokenizeCsvLine(headerLine.text, delimiter);
  const expectedColumns =
    headerLine.text.trim().length > 0 ? headerTokens.columnCount : 0;

  const builder = new RangeSetBuilder<Decoration>();
  const seenLines = new Set<number>();

  for (const range of view.visibleRanges) {
    let pos = range.from;
    while (pos <= range.to) {
      const line = doc.lineAt(pos);
      if (!seenLines.has(line.number)) {
        seenLines.add(line.number);
        const isHeader = line.number === 1;
        const isBlank = line.text.trim().length === 0;

        if (!isBlank) {
          const tokens = isHeader
            ? headerTokens
            : tokenizeCsvLine(line.text, delimiter);

          const hasMismatch =
            !isHeader &&
            expectedColumns > 1 &&
            tokens.columnCount !== expectedColumns;

          if (isHeader) {
            builder.add(line.from, line.from, HEADER_LINE_DECO);
          } else if (hasMismatch || tokens.hasUnclosedQuote) {
            builder.add(line.from, line.from, MISMATCH_LINE_DECO);
          }

          // Mark fields and delimiters in strictly increasing order.
          const colDecos = isHeader ? HEADER_COLUMN_DECOS : COLUMN_DECOS;
          for (let i = 0; i < tokens.fields.length; i++) {
            const field = tokens.fields[i];
            if (field.to > field.from) {
              if (tokens.hasUnclosedQuote && i === tokens.fields.length - 1) {
                builder.add(
                  line.from + field.from,
                  line.from + field.to,
                  UNCLOSED_QUOTE_DECO,
                );
              } else if (rainbowColors) {
                builder.add(
                  line.from + field.from,
                  line.from + field.to,
                  colDecos[i % RAINBOW_COLUMN_COUNT],
                );
              } else if (isHeader) {
                builder.add(
                  line.from + field.from,
                  line.from + field.to,
                  HEADER_PLAIN_DECO,
                );
              }
            }
            if (i < tokens.delimiters.length) {
              const delimPos = line.from + tokens.delimiters[i];
              builder.add(delimPos, delimPos + 1, DELIMITER_DECO);
            }
          }
        }
      }

      if (line.to >= doc.length) break;
      pos = line.to + 1;
    }
  }

  return builder.finish();
}

const HEADER_PLAIN_DECO = Decoration.mark({ class: "cm-csv-header" });

function createCsvHighlightPlugin(rainbowColors: boolean) {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        this.decorations = buildCsvDecorations(view, rainbowColors);
      }

      update(update: ViewUpdate) {
        if (update.docChanged || update.viewportChanged) {
          this.decorations = buildCsvDecorations(update.view, rainbowColors);
        }
      }
    },
    {
      decorations: (v) => v.decorations,
    },
  );
}

const csvColumnTooltipExtension = showTooltip.compute(
  ["doc", "selection"],
  (state): Tooltip | null => {
    const sel = state.selection.main;
    if (!sel.empty || state.doc.lines < 2) return null;

    const line = state.doc.lineAt(sel.head);
    if (line.number === 1 || line.text.trim().length === 0) return null;

    const delimiter = detectDelimiter(getDocSample(state.doc));
    const headerLine = state.doc.line(1);
    if (headerLine.text.trim().length === 0) return null;

    const headers = parseCsvHeaderNames(headerLine.text, delimiter);
    const tokens = tokenizeCsvLine(line.text, delimiter);
    const field = getColumnAtOffset(tokens, sel.head - line.from);
    if (!field) return null;

    const colName = headers[field.index] ?? `Column ${field.index + 1}`;
    const expectedColumns = headers.length;
    const hasMismatch =
      expectedColumns > 1 && tokens.columnCount !== expectedColumns;

    return {
      pos: sel.head,
      above: true,
      create: () => {
        const dom = document.createElement("div");
        dom.className = "cm-csv-col-tooltip";

        const colSpan = document.createElement("span");
        colSpan.className = "cm-csv-col-tooltip-name";
        colSpan.textContent = `Col ${field.index + 1}: ${colName}`;
        dom.appendChild(colSpan);

        if (tokens.hasUnclosedQuote) {
          const warn = document.createElement("span");
          warn.className = "cm-csv-col-tooltip-warn";
          warn.textContent = "Unclosed quote";
          dom.appendChild(warn);
        } else if (hasMismatch) {
          const warn = document.createElement("span");
          warn.className = "cm-csv-col-tooltip-warn";
          warn.textContent = `${tokens.columnCount}/${expectedColumns} cols`;
          dom.appendChild(warn);
        }

        return { dom };
      },
    };
  },
);

const csvTheme = EditorView.theme({
  ".cm-csv-header-line": {
    backgroundColor: "var(--bg-surface-elevated)",
    borderBottom: "1px solid var(--border-color)",
  },
  ".cm-csv-header": {
    fontWeight: "600",
  },
  ".cm-csv-delimiter": {
    color: "var(--text-subtle)",
    opacity: "0.75",
    fontWeight: "400",
  },
  ".cm-csv-error-line": {
    backgroundColor: "var(--status-danger-bg)",
  },
  ".cm-csv-unclosed-quote": {
    color: "var(--status-danger-text)",
    textDecoration: "underline wavy var(--status-danger-text)",
    textUnderlineOffset: "2px",
  },
  ".cm-csv-col-0": { color: "var(--accent-yellow)" },
  ".cm-csv-col-1": { color: "var(--accent)" },
  ".cm-csv-col-2": { color: "var(--accent-blue)" },
  ".cm-csv-col-3": { color: "var(--accent-purple)" },
  ".cm-csv-col-4": { color: "var(--accent-red)" },
  ".cm-csv-col-5": { color: "var(--accent-hover)" },
  ".cm-tooltip.cm-csv-col-tooltip": {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: "2px 8px",
    fontFamily: "var(--font-mono)",
    fontSize: "11px",
    lineHeight: "1.4",
    whiteSpace: "nowrap",
    pointerEvents: "none",
    color: "var(--text-highlight)",
  },
  ".cm-csv-col-tooltip-warn": {
    color: "var(--status-danger-text)",
    fontWeight: "600",
  },
});

/**
 * Lazy-loaded CodeMirror 6 extension providing Rainbow CSV coloring,
 * header styling, muted delimiters, structural error hints, and a
 * lightweight active-cursor column tooltip.
 */
export function csvHighlightExtension(
  options: CsvHighlightOptions = {},
): Extension {
  const { rainbowColors = true, columnTooltip = true } = options;
  const extensions: Extension[] = [
    createCsvHighlightPlugin(rainbowColors),
    csvTheme,
  ];
  if (columnTooltip) {
    extensions.push(csvColumnTooltipExtension);
  }
  return extensions;
}
