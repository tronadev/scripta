import type { Extension } from "@codemirror/state";
import { LanguageSupport } from "@codemirror/language";
import { cssColorSwatchExtension } from "./cssColorSwatch";
import { mermaidFoldService, mermaidStreamLanguage } from "./mermaidLanguage";

/**
 * Lightweight syntax-highlighting bundle for fenced ```` ```mermaid ```` blocks
 * inside Markdown tabs (reuses the exact same StreamLanguage as standalone `.mmd`).
 */
export function mermaidLanguageSupport(): LanguageSupport {
  return new LanguageSupport(mermaidStreamLanguage);
}

/**
 * Full CodeMirror 6 extension bundle for standalone `.mmd` / `.mermaid` tabs:
 * - Zero-dependency Mermaid syntax highlighting (`StreamLanguage`)
 * - Block folding (`subgraph` / `loop` / `alt` / `{ ... }`)
 * - Inline color swatch & picker (`style`, `classDef`, `themeVariables`)
 */
export function mermaidExtension(): Extension {
  return [
    mermaidLanguageSupport(),
    mermaidFoldService,
    cssColorSwatchExtension,
  ];
}
