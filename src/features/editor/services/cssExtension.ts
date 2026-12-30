import type { Extension } from "@codemirror/state";
import { css } from "@codemirror/lang-css";
import { cssColorSwatchExtension } from "./cssColorSwatch";

/**
 * Lazy-loaded CodeMirror 6 extension bundle for CSS/SCSS/LESS tabs:
 * - Official `@codemirror/lang-css` parser & completion
 * - Inline clickable color swatches (zero extra npm dependencies)
 */
export function cssExtension(): Extension {
  return [css(), cssColorSwatchExtension];
}
