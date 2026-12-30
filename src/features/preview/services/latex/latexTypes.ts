import type { DocumentHeadingItem, DocumentScrollSyncMode } from "../../hooks/useDocumentScrollSync";

export type KatexModule = typeof import("katex").default;

export type LatexPaperLayout = "paper" | "full";
export type LatexFontFamily = "serif" | "sans";
export type LatexScrollSyncMode = DocumentScrollSyncMode;

export interface LatexHeadingItem extends DocumentHeadingItem {
  /** Hierarchical section number (e.g. "1", "1.2") when numbering is enabled. */
  number?: string;
}

export interface LatexDiagnostic {
  message: string;
  line: number;
  source?: string;
}

export interface LatexCompileOptions {
  locale?: string;
  numberSections?: boolean;
  numberEquations?: boolean;
  /** Optional already-loaded KaTeX instance for synchronous compilation. */
  katex?: KatexModule | null;
}

export interface LatexRenderResult {
  html: string;
  /** Plain text title (for HTML <title> and filenames). */
  title: string;
  /** Sanitized inline HTML title (renders \LaTeX{}, bold, math). */
  titleHtml: string;
  /** Plain text author. */
  author: string;
  /** Sanitized inline HTML author. */
  authorHtml: string;
  /** Formatted date string. */
  date: string;
  headings: LatexHeadingItem[];
  hasErrors: boolean;
  errors: string[];
  diagnostics: LatexDiagnostic[];
}
