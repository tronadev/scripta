import { RangeSetBuilder, type Extension } from "@codemirror/state";
import { syntaxTree } from "@codemirror/language";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { findCssColorsInLine, type CssColorMatch } from "./cssColorParser";
import {
  closeActiveColorPicker,
  openInlineColorPicker,
} from "./inlineColorPickerPopover";

export interface ColorSwatchExtensionOptions {
  /**
   * Predicate returning true if a syntax node name should be skipped
   * (defaults to skipping comment nodes so `/* #fff *\/` and `<!-- #fff -->` stay clean).
   */
  shouldSkipNode?: (nodeName: string) => boolean;
}

const defaultShouldSkipNode = (nodeName: string): boolean =>
  nodeName.toLowerCase().includes("comment");

class ColorSwatchWidget extends WidgetType {
  private readonly color: CssColorMatch;
  private readonly readOnly: boolean;

  constructor(color: CssColorMatch, readOnly: boolean) {
    super();
    this.color = color;
    this.readOnly = readOnly;
  }

  eq(other: ColorSwatchWidget): boolean {
    return (
      other.color.raw === this.color.raw &&
      other.color.from === this.color.from &&
      other.color.to === this.color.to &&
      other.readOnly === this.readOnly
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const wrap = document.createElement("span");
    wrap.className = "cm-css-color-swatch";
    wrap.setAttribute("role", "button");
    wrap.setAttribute("tabindex", "-1");
    wrap.setAttribute("aria-label", `Color swatch for ${this.color.raw}`);
    wrap.title =
      this.color.hex6 && !this.readOnly
        ? `${this.color.raw} — Click to edit color`
        : this.color.raw;

    const fill = document.createElement("span");
    fill.className = "cm-css-color-swatch-fill";
    fill.style.backgroundColor = this.color.cssColor;
    wrap.appendChild(fill);

    if (this.color.hex6 && !this.readOnly) {
      wrap.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
      wrap.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();

        let liveFrom = this.color.from;
        let liveTo = this.color.to;
        let liveRaw = this.color.raw;

        const currentSlice = view.state.doc.sliceString(liveFrom, liveTo);
        if (currentSlice !== liveRaw) return;

        openInlineColorPicker({
          anchorEl: wrap,
          color: this.color,
          onChange: (nextColorText) => {
            if (nextColorText === liveRaw) return;
            const docSlice = view.state.doc.sliceString(liveFrom, liveTo);
            if (docSlice !== liveRaw) return;

            view.dispatch({
              changes: {
                from: liveFrom,
                to: liveTo,
                insert: nextColorText,
              },
            });
            liveTo = liveFrom + nextColorText.length;
            liveRaw = nextColorText;
            fill.style.backgroundColor = nextColorText;
          },
        });
      });
    }

    return wrap;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

const REF_PREFIX_RE = /(?:url\(\s*['"]?|href\s*=\s*['"])$/i;

function isFragmentReference(lineText: string, matchFrom: number, raw: string): boolean {
  if (!raw.startsWith("#")) return false;
  const before = lineText.slice(Math.max(0, matchFrom - 24), matchFrom);
  return REF_PREFIX_RE.test(before);
}

function buildColorSwatchDecorations(
  view: EditorView,
  shouldSkipNode: (nodeName: string) => boolean,
): DecorationSet {
  const { doc, readOnly } = view.state;
  const builder = new RangeSetBuilder<Decoration>();
  const seenLines = new Set<number>();
  const tree = syntaxTree(view.state);

  for (const range of view.visibleRanges) {
    let pos = range.from;
    while (pos <= range.to) {
      const line = doc.lineAt(pos);
      if (!seenLines.has(line.number)) {
        seenLines.add(line.number);
        const matches = findCssColorsInLine(line.text);
        for (const match of matches) {
          if (isFragmentReference(line.text, match.from, match.raw)) continue;
          const absFrom = line.from + match.from;
          const absTo = line.from + match.to;
          const nodeName = tree.resolveInner(absFrom, 1).name;
          if (shouldSkipNode(nodeName)) continue;

          builder.add(
            absFrom,
            absFrom,
            Decoration.widget({
              widget: new ColorSwatchWidget(
                { ...match, from: absFrom, to: absTo },
                readOnly,
              ),
              side: -1,
            }),
          );
        }
      }
      if (line.to >= doc.length) break;
      pos = line.to + 1;
    }
  }

  return builder.finish();
}

const cssColorSwatchTheme = EditorView.baseTheme({
  ".cm-css-color-swatch": {
    position: "relative",
    display: "inline-block",
    width: "0.78em",
    height: "0.78em",
    marginRight: "0.35em",
    verticalAlign: "-0.08em",
    borderRadius: "2px",
    border: "1px solid var(--border-color)",
    overflow: "hidden",
    backgroundColor: "#ffffff",
    backgroundImage:
      "linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)",
    backgroundSize: "6px 6px",
    backgroundPosition: "0 0, 0 3px, 3px -3px, -3px 0",
    boxSizing: "border-box",
    cursor: "pointer",
  },
  ".cm-css-color-swatch-fill": {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
  },
});

/**
 * Reusable CodeMirror 6 inline color swatch extension backed by Scripta's
 * OS/browser-independent color picker popover (suitable for CSS, SVG, HTML, etc.).
 */
export function createColorSwatchExtension(
  options: ColorSwatchExtensionOptions = {},
): Extension {
  const shouldSkipNode = options.shouldSkipNode ?? defaultShouldSkipNode;

  const plugin = ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        this.decorations = buildColorSwatchDecorations(view, shouldSkipNode);
      }

      update(update: ViewUpdate): void {
        if (
          update.docChanged ||
          update.viewportChanged ||
          update.state.readOnly !== update.startState.readOnly
        ) {
          this.decorations = buildColorSwatchDecorations(
            update.view,
            shouldSkipNode,
          );
        }
      }

      destroy(): void {
        closeActiveColorPicker();
      }
    },
    {
      decorations: (p) => p.decorations,
    },
  );

  return [plugin, cssColorSwatchTheme];
}

/**
 * Default inline color swatch extension for CSS/SCSS/LESS tabs.
 */
export const cssColorSwatchExtension: Extension = createColorSwatchExtension();
