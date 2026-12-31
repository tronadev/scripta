import { json, jsonParseLinter } from "@codemirror/lang-json";
import { StateEffect, StateField, type Extension } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  hoverTooltip,
  showTooltip,
  type DecorationSet,
  type Tooltip,
  type ViewUpdate,
} from "@codemirror/view";
import type { JsonExtensionOptions } from "../../../core/types/file.types";
import { getJsonPathAtPosition } from "./jsonPathUtils";

interface JsonDiagnosticItem {
  from: number;
  to: number;
  message: string;
}

const setJsonDiagnosticEffect = StateEffect.define<JsonDiagnosticItem | null>();

const jsonDiagnosticField = StateField.define<JsonDiagnosticItem | null>({
  create: () => null,
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setJsonDiagnosticEffect)) {
        return effect.value;
      }
    }
    if (tr.docChanged) {
      return null;
    }
    return value;
  },
});

const ERROR_LINE_DECO = Decoration.line({ class: "cm-json-error-line" });
const ERROR_MARK_DECO = Decoration.mark({ class: "cm-json-error-mark" });

const runJsonParseLinter = jsonParseLinter();

function computeJsonDiagnostic(view: EditorView): JsonDiagnosticItem | null {
  const docText = view.state.doc.toString();
  if (!docText.trim()) return null;

  const results = runJsonParseLinter(view);
  if (results.length === 0) return null;

  const first = results[0];
  const docLen = view.state.doc.length;
  const from = Math.max(0, Math.min(first.from, Math.max(0, docLen - 1)));
  const to =
    first.to > first.from
      ? Math.min(first.to, docLen)
      : Math.min(from + 1, docLen);

  return {
    from,
    to,
    message: first.message,
  };
}

function createJsonDiagnosticPlugin() {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet = Decoration.none;
      private view: EditorView;
      private timer: ReturnType<typeof setTimeout> | null = null;
      private destroyed = false;

      constructor(view: EditorView) {
        this.view = view;
        this.schedule(0);
      }

      update(update: ViewUpdate) {
        if (update.docChanged) {
          this.decorations = Decoration.none;
          this.schedule(180);
        }
      }

      destroy() {
        this.destroyed = true;
        if (this.timer) {
          clearTimeout(this.timer);
          this.timer = null;
        }
      }

      private schedule(delay: number) {
        if (this.timer) clearTimeout(this.timer);
        this.timer = setTimeout(() => {
          this.timer = null;
          if (this.destroyed) return;
          const diag = computeJsonDiagnostic(this.view);
          this.decorations = this.buildDecorations(diag);
          this.view.dispatch({
            effects: setJsonDiagnosticEffect.of(diag),
          });
        }, delay);
      }

      private buildDecorations(diag: JsonDiagnosticItem | null): DecorationSet {
        if (!diag || this.view.state.doc.length === 0) {
          return Decoration.none;
        }
        const line = this.view.state.doc.lineAt(diag.from);
        const decos = [ERROR_LINE_DECO.range(line.from)];
        if (diag.to > diag.from) {
          decos.push(ERROR_MARK_DECO.range(diag.from, diag.to));
        }
        return Decoration.set(decos, true);
      }
    },
    {
      decorations: (v) => v.decorations,
    },
  );
}

const jsonDiagnosticHover = hoverTooltip((view, pos) => {
  const diag = view.state.field(jsonDiagnosticField, false);
  if (!diag) return null;

  const line = view.state.doc.lineAt(diag.from);
  if (pos < line.from || pos > line.to) return null;

  return {
    pos: diag.from,
    end: diag.to,
    above: true,
    create: () => {
      const dom = document.createElement("div");
      dom.className = "cm-json-error-tooltip";
      dom.textContent = diag.message;
      return { dom };
    },
  };
});

const jsonPathTooltipExtension = showTooltip.compute(
  ["doc", "selection"],
  (state): Tooltip | null => {
    const sel = state.selection.main;
    if (!sel.empty || state.doc.length === 0) return null;

    const path = getJsonPathAtPosition(state, sel.head);
    if (!path) return null;

    return {
      pos: sel.head,
      above: true,
      create: () => {
        const dom = document.createElement("button");
        dom.type = "button";
        dom.className = "cm-json-path-tooltip";
        dom.title = "Click to copy JSONPath";
        dom.textContent = path;

        dom.addEventListener("mousedown", (e) => {
          // Keep editor focus and caret intact
          e.preventDefault();
        });
        dom.addEventListener("click", () => {
          void navigator.clipboard?.writeText(path).then(() => {
            dom.textContent = `Copied: ${path}`;
            dom.classList.add("cm-json-path-tooltip-copied");
            setTimeout(() => {
              dom.textContent = path;
              dom.classList.remove("cm-json-path-tooltip-copied");
            }, 1100);
          });
        });

        return { dom };
      },
    };
  },
);

const jsonEditorTheme = EditorView.theme({
  ".cm-json-error-line": {
    backgroundColor: "var(--status-danger-bg)",
  },
  ".cm-json-error-mark": {
    textDecoration: "underline wavy var(--accent-red)",
    textUnderlineOffset: "2px",
    textDecorationThickness: "1.5px",
  },
  ".cm-tooltip.cm-json-error-tooltip": {
    maxWidth: "360px",
    padding: "4px 8px",
    borderRadius: "6px",
    border: "1px solid var(--status-danger-border)",
    backgroundColor: "var(--bg-surface)",
    color: "var(--status-danger-text)",
    fontFamily: "var(--font-mono)",
    fontSize: "11px",
    lineHeight: "1.4",
    boxShadow: "var(--shadow-popover)",
  },
  ".cm-tooltip.cm-json-path-tooltip": {
    padding: "2px 8px",
    borderRadius: "5px",
    border: "1px solid var(--border-color)",
    backgroundColor: "var(--bg-surface)",
    color: "var(--text-highlight)",
    fontFamily: "var(--font-mono)",
    fontSize: "11px",
    lineHeight: "1.4",
    whiteSpace: "nowrap",
    cursor: "pointer",
    pointerEvents: "auto",
    boxShadow: "var(--shadow-popover)",
  },
  ".cm-tooltip.cm-json-path-tooltip:hover": {
    borderColor: "var(--accent)",
    color: "var(--accent)",
  },
  ".cm-tooltip.cm-json-path-tooltip-copied": {
    borderColor: "var(--accent)",
    color: "var(--accent)",
  },
});

/**
 * Lazy-loaded CodeMirror 6 extension bundle for JSON tabs:
 * - Official `@codemirror/lang-json` parser & folding
 * - Lightweight inline syntax diagnostics using `jsonParseLinter()` (zero extra npm deps)
 * - Active-cursor JSONPath tooltip with click-to-copy
 */
export function createJsonExtension(
  options: JsonExtensionOptions = {},
): Extension {
  const { syntaxDiagnostics = true, pathTooltip = true } = options;
  const extensions: Extension[] = [json(), jsonEditorTheme];

  if (syntaxDiagnostics) {
    extensions.push(
      jsonDiagnosticField,
      createJsonDiagnosticPlugin(),
      jsonDiagnosticHover,
    );
  }

  if (pathTooltip) {
    extensions.push(jsonPathTooltipExtension);
  }

  return extensions;
}
