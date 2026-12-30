import { foldService, StreamLanguage } from "@codemirror/language";
import type { StringStream } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";

const DIAGRAM_HEADERS = new Set([
  "flowchart",
  "flowchart-v2",
  "graph",
  "sequenceDiagram",
  "classDiagram",
  "classDiagram-v2",
  "stateDiagram",
  "stateDiagram-v2",
  "erDiagram",
  "journey",
  "gantt",
  "pie",
  "gitGraph",
  "mindmap",
  "timeline",
  "quadrantChart",
  "requirementDiagram",
  "C4Context",
  "C4Container",
  "C4Component",
  "C4Dynamic",
  "C4Deployment",
  "sankey-beta",
  "xychart-beta",
  "block-beta",
  "kanban",
  "architecture-beta",
  "zenuml",
]);

const MERMAID_KEYWORDS = new Set([
  "subgraph",
  "end",
  "direction",
  "TD",
  "TB",
  "BT",
  "RL",
  "LR",
  "participant",
  "actor",
  "as",
  "activate",
  "deactivate",
  "loop",
  "alt",
  "else",
  "opt",
  "par",
  "and",
  "critical",
  "option",
  "break",
  "rect",
  "autonumber",
  "create",
  "destroy",
  "note",
  "Note",
  "over",
  "left",
  "right",
  "of",
  "classDef",
  "class",
  "style",
  "linkStyle",
  "click",
  "call",
  "href",
  "section",
  "state",
  "title",
  "dateFormat",
  "axisFormat",
  "tickInterval",
  "excludes",
  "includes",
  "todayMarker",
  "showData",
  "accTitle",
  "accDescr",
  "commit",
  "branch",
  "checkout",
  "merge",
  "cherry-pick",
  "x-axis",
  "y-axis",
  "bar",
  "line",
  "columns",
]);

const MERMAID_ARROWS_RE =
  /^(?:<-->|<==>|-\.->|-\.-|-->|---|==>|===|--o|--x|o--o|x--x|<<-->>|-->>|->>|--\)|-\)|--x|-x|<\|--|--\|>|\*--|o--|\.\.>|\|\|--o\{|\}o--\|\||\|\|--\|\{|\}\|--\|\||\|\|--\|\||o\{--\|o|:\s)/;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}\b/;
const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_-]*/;
const NUMBER_RE = /^\d+(?:\.\d+)?/;

interface MermaidStreamState {
  inDirective: boolean;
}

/**
 * Lightweight zero-dependency CodeMirror 6 StreamLanguage tokenizer for Mermaid.
 * Shared between standalone `.mmd` tabs and fenced ```` ```mermaid ```` blocks in Markdown.
 */
export const mermaidStreamLanguage = StreamLanguage.define<MermaidStreamState>({
  name: "mermaid",
  startState: () => ({ inDirective: false }),
  token(stream: StringStream, state: MermaidStreamState): string | null {
    if (state.inDirective) {
      if (stream.match(/.*?\}\s*%%/)) {
        state.inDirective = false;
      } else {
        stream.skipToEnd();
      }
      return "meta";
    }

    if (stream.eatSpace()) return null;

    // Directives: %%{init: ...}%%
    if (stream.match("%%{")) {
      if (stream.match(/.*?\}\s*%%/)) {
        return "meta";
      }
      state.inDirective = true;
      stream.skipToEnd();
      return "meta";
    }

    // Line comments: %% ...
    if (stream.match("%%")) {
      stream.skipToEnd();
      return "comment";
    }

    // Quoted strings
    if (stream.peek() === '"') {
      stream.next();
      while (!stream.eol()) {
        const ch = stream.next();
        if (ch === "\\") {
          stream.next();
        } else if (ch === '"') {
          break;
        }
      }
      return "string";
    }

    // Hex colors (for style/classDef/themeVariables)
    if (stream.match(HEX_COLOR_RE)) {
      return "atom";
    }

    // Connectors & relationship arrows
    if (stream.match(MERMAID_ARROWS_RE)) {
      return "operator";
    }

    // Edge label delimiters |label|
    if (stream.peek() === "|") {
      stream.next();
      return "punctuation";
    }

    // Node shape brackets
    const ch = stream.peek();
    if (
      ch === "[" ||
      ch === "]" ||
      ch === "(" ||
      ch === ")" ||
      ch === "{" ||
      ch === "}"
    ) {
      stream.next();
      return "bracket";
    }

    // Numbers
    if (stream.match(NUMBER_RE)) {
      return "number";
    }

    // Diagram headers, keywords, and identifiers
    if (stream.match(IDENT_RE)) {
      const word = stream.current();
      if (DIAGRAM_HEADERS.has(word)) return "keyword";
      if (MERMAID_KEYWORDS.has(word)) return "keyword";
      return "variableName";
    }

    stream.next();
    return null;
  },
  languageData: {
    commentTokens: { line: "%%" },
  },
});

const BLOCK_START_RE =
  /^\s*(?:subgraph|loop|alt|opt|par|critical|break|rect)\b/;
const BLOCK_END_RE = /^\s*end\b/;

/**
 * CodeMirror 6 fold service for Mermaid block structures:
 * - `subgraph / loop / alt / opt / par / critical / break / rect ... end`
 * - Brace blocks `{ ... }` (used in `erDiagram`, `classDiagram`, `stateDiagram-v2`)
 */
export const mermaidFoldService = foldService.of(
  (state: EditorState, lineStart: number, lineEnd: number) => {
    const firstLine = state.doc.sliceString(lineStart, lineEnd);
    const totalLines = state.doc.lines;
    const startLineNum = state.doc.lineAt(lineStart).number;

    // 1. Keyword block (`subgraph` .. `end`, `loop` .. `end`, etc.)
    if (BLOCK_START_RE.test(firstLine)) {
      let depth = 1;
      for (let ln = startLineNum + 1; ln <= totalLines; ln++) {
        const line = state.doc.line(ln);
        const text = line.text;
        if (text.trimStart().startsWith("%%")) continue;
        if (BLOCK_START_RE.test(text)) {
          depth++;
        } else if (BLOCK_END_RE.test(text)) {
          depth--;
          if (depth === 0) {
            return { from: lineEnd, to: line.to };
          }
        }
      }
      return null;
    }

    // 2. Brace block (`{` ... `}`)
    const trimmed = firstLine.trimEnd();
    if (trimmed.endsWith("{") && !trimmed.trimStart().startsWith("%%")) {
      let depth = 0;
      for (const ch of trimmed) {
        if (ch === "{") depth++;
        else if (ch === "}") depth--;
      }
      if (depth <= 0) return null;

      for (let ln = startLineNum + 1; ln <= totalLines; ln++) {
        const line = state.doc.line(ln);
        if (line.text.trimStart().startsWith("%%")) continue;
        for (const ch of line.text) {
          if (ch === "{") depth++;
          else if (ch === "}") {
            depth--;
            if (depth === 0) {
              return { from: lineEnd, to: line.to };
            }
          }
        }
      }
    }

    return null;
  },
);
