import {
  resolveExportFileName,
  sanitizeTabName,
  triggerFileDownload,
} from "../../../core/utils/exportNaming";
import type { LatexFontFamily, LatexRenderResult } from "./latex/latexTypes";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const STANDALONE_LATEX_STYLES = `
:root { color-scheme: light dark; line-height: 1.75; }
body { margin: 0; padding: 2.5rem 1.25rem; background: #f8fafc; color: #0f172a; font-family: Georgia, "Times New Roman", serif; }
body[data-font="sans"] { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
article { max-width: 780px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 2.5rem 3rem; }
header { text-align: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 1.5rem; margin-bottom: 2rem; }
header h1 { font-size: 1.9rem; margin: 0 0 0.5rem; }
header .author { font-size: 0.95rem; font-weight: 500; }
header .date { font-size: 0.85rem; color: #64748b; margin-top: 0.25rem; }
h1.latex-h1 { font-size: 1.45rem; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.25rem; margin-top: 1.8rem; }
h2.latex-h2 { font-size: 1.2rem; margin-top: 1.4rem; }
h3.latex-h3 { font-size: 1.05rem; margin-top: 1.2rem; }
p { text-align: justify; hyphens: auto; margin: 0.75rem 0; }
.latex-logo { font-family: Georgia, "Times New Roman", serif; letter-spacing: -0.02em; }
.latex-logo .latex-a { font-size: 0.72em; vertical-align: 0.22em; margin-left: -0.22em; margin-right: -0.08em; }
.latex-logo .latex-e { font-size: 0.82em; vertical-align: -0.18em; margin-left: -0.06em; margin-right: -0.04em; }
.latex-eq-row { display: flex; align-items: center; gap: 1rem; margin: 1.25rem 0; }
.latex-eq-math { flex: 1; text-align: center; overflow-x: auto; }
.latex-eq-num { font-size: 0.9rem; color: #475569; white-space: nowrap; }
.latex-math-block { margin: 1.25rem 0; text-align: center; overflow-x: auto; }
.latex-abstract { margin: 1.5rem 2rem; padding: 1rem 1.25rem; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 0.92rem; }
.latex-abstract-title { display: block; text-align: center; text-transform: uppercase; font-size: 0.78rem; letter-spacing: 0.08em; margin-bottom: 0.5rem; }
.latex-quote { margin: 1rem 2rem; padding-left: 1rem; border-left: 3px solid #cbd5e1; color: #334155; font-style: italic; }
.latex-verbatim { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 0.85rem 1rem; overflow-x: auto; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.85rem; }
.latex-theorem { margin: 1rem 0; padding: 0.75rem 1rem; border-left: 3px solid #6366f1; background: #eef2ff; border-radius: 0 6px 6px 0; }
.latex-theorem-title, .latex-proof-title { font-weight: 700; }
.latex-proof-title { font-style: italic; }
.latex-proof::after { content: "□"; float: right; color: #64748b; }
.latex-tabular { width: 100%; border-collapse: collapse; margin: 1rem 0; }
.latex-tabular th, .latex-tabular td { border: 1px solid #cbd5e1; padding: 0.45rem 0.7rem; font-size: 0.9rem; }
.latex-tabular thead th { background: #f1f5f9; font-weight: 600; }
.latex-footnotes { margin-top: 2rem; padding-top: 1rem; border-top: 1px solid #cbd5e1; font-size: 0.85rem; color: #475569; }
.latex-ref, .latex-link { color: #2563eb; text-decoration: none; }
.latex-ref:hover, .latex-link:hover { text-decoration: underline; }
.latex-figure { text-align: center; margin: 1.5rem 0; }
.latex-caption { font-size: 0.88rem; color: #475569; margin-top: 0.5rem; }
.latex-code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.88em; background: #f1f5f9; padding: 0.1em 0.35em; border-radius: 4px; }
@media (prefers-color-scheme: dark) {
  body { background: #181825; color: #cdd6f4; }
  article { background: #1e1e2e; border-color: #313244; }
  header, h1.latex-h1, .latex-footnotes { border-color: #313244; }
  .latex-abstract, .latex-verbatim, .latex-tabular thead th, .latex-code { background: #252538; border-color: #313244; }
  .latex-theorem { background: rgba(99, 102, 241, 0.12); border-color: #818cf8; }
  .latex-tabular th, .latex-tabular td { border-color: #313244; }
  .latex-ref, .latex-link { color: #89b4fa; }
}
@media print {
  body { background: #ffffff !important; color: #0f172a !important; padding: 0; }
  article { border: none !important; padding: 0 !important; max-width: 100% !important; }
}
`.trim();

/**
 * Exports a compiled LaTeX preview document as a standalone `.html` file.
 */
export function exportLatexAsHtml(
  result: LatexRenderResult,
  baseFileName = "document",
  fontFamily: LatexFontFamily = "serif",
): void {
  const safeName = sanitizeTabName(baseFileName, "document");
  const fileName = resolveExportFileName(safeName, "html");
  const docTitle = result.title || safeName;

  const headerHtml =
    result.titleHtml || result.authorHtml || result.date
      ? `<header>
${result.titleHtml ? `  <h1>${result.titleHtml}</h1>\n` : ""}${result.authorHtml ? `  <div class="author">${result.authorHtml}</div>\n` : ""}${result.date ? `  <div class="date">${escapeHtml(result.date)}</div>\n` : ""}</header>`
      : "";

  const docHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(docTitle)}</title>
  <style>${STANDALONE_LATEX_STYLES}</style>
</head>
<body data-font="${fontFamily}">
  <article>
${headerHtml}
${result.html}
  </article>
</body>
</html>
`;

  const blob = new Blob([docHtml], { type: "text/html;charset=utf-8" });
  triggerFileDownload(blob, fileName);
}
