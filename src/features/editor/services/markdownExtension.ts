import type { Extension } from "@codemirror/state";
import { LanguageDescription } from "@codemirror/language";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import type { MarkdownExtensionOptions } from "../../../core/types/file.types";
import { markdownHangingIndent } from "./markdownHangingIndent";
import { markdownFormattingKeymap } from "./markdownCommands";
import { markdownMathHighlight } from "./markdownMathHighlight";

/**
 * Lazy language descriptions for syntax highlighting inside fenced code blocks.
 * Reuses already installed `@codemirror/lang-*` chunks so zero bytes are added
 * to the critical bundle.
 */
const MARKDOWN_CODE_LANGUAGES: readonly LanguageDescription[] = [
  LanguageDescription.of({
    name: "JavaScript",
    alias: ["js", "jsx", "mjs", "cjs"],
    load: async () => {
      const { javascript } = await import("@codemirror/lang-javascript");
      return javascript({ jsx: true, typescript: false });
    },
  }),
  LanguageDescription.of({
    name: "TypeScript",
    alias: ["ts", "tsx", "mts", "cts"],
    load: async () => {
      const { javascript } = await import("@codemirror/lang-javascript");
      return javascript({ jsx: true, typescript: true });
    },
  }),
  LanguageDescription.of({
    name: "HTML",
    alias: ["htm", "xml", "svg"],
    load: async () => {
      const { html } = await import("@codemirror/lang-html");
      return html();
    },
  }),
  LanguageDescription.of({
    name: "CSS",
    alias: ["scss", "less"],
    load: async () => {
      const { css } = await import("@codemirror/lang-css");
      return css();
    },
  }),
  LanguageDescription.of({
    name: "JSON",
    alias: ["jsonc"],
    load: async () => {
      const { json } = await import("@codemirror/lang-json");
      return json();
    },
  }),
  LanguageDescription.of({
    name: "Python",
    alias: ["py"],
    load: async () => {
      const { python } = await import("@codemirror/lang-python");
      return python();
    },
  }),
  LanguageDescription.of({
    name: "LaTeX",
    alias: ["tex", "latex"],
    load: async () => {
      const [{ LanguageSupport, StreamLanguage }, { stex }] = await Promise.all(
        [
          import("@codemirror/language"),
          import("@codemirror/legacy-modes/mode/stex"),
        ],
      );
      return new LanguageSupport(StreamLanguage.define(stex));
    },
  }),
  LanguageDescription.of({
    name: "Mermaid",
    alias: ["mermaid", "mmd"],
    load: async () => {
      const { mermaidLanguageSupport } = await import("./mermaidExtension");
      return mermaidLanguageSupport();
    },
  }),
];

/**
 * Builds the configurable CodeMirror 6 extension bundle for Markdown tabs:
 * - GFM syntax parsing (`markdownLanguage`)
 * - `pasteURLAsLink` and `markdownKeymap` list continuation
 * - Lazy fenced code block highlighting (`codeBlockHighlight`)
 * - Local formatting shortcuts (`markdownFormattingKeymap`)
 * - Optional hanging indent for soft-wrapped lists (`hangingIndent && lineWrapping`)
 */
export function markdownExtension(
  options?: MarkdownExtensionOptions,
): Extension {
  const hangingIndent = options?.hangingIndent ?? true;
  const codeBlockHighlight = options?.codeBlockHighlight ?? true;
  const lineWrapping = options?.lineWrapping ?? true;

  return [
    markdown({
      base: markdownLanguage,
      codeLanguages: codeBlockHighlight ? MARKDOWN_CODE_LANGUAGES : undefined,
      addKeymap: true,
      pasteURLAsLink: true,
    }),
    markdownFormattingKeymap,
    markdownMathHighlight,
    hangingIndent && lineWrapping ? markdownHangingIndent : [],
  ];
}
