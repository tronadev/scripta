import { EditorState, type Extension } from "@codemirror/state";
import { html } from "@codemirror/lang-html";
import { cssColorSwatchExtension } from "./cssColorSwatch";
import { svgCompletionSource } from "./svgCompletionSource";

/**
 * Lazy-loaded CodeMirror 6 extension bundle for standalone `.svg` tabs:
 * - XML/SVG syntax highlighting & folding (`@codemirror/lang-html`)
 * - Inline clickable color swatches (excluding `url(#id)` / `href="#id"` refs)
 * - Context-aware SVG element, attribute, and `url(#id)` completion
 *
 * Registered via `EditorState.languageData` so zero bytes are added to the
 * critical bundle.
 */
export function svgExtension(): Extension {
  return [
    html(),
    cssColorSwatchExtension,
    EditorState.languageData.of(() => [{ autocomplete: svgCompletionSource }]),
  ];
}
