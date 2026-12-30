import {
  resolveExportFileName,
  sanitizeTabName,
  triggerFileDownload,
} from "../../../core/utils/exportNaming";

function escapeTitle(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const STANDALONE_HTML_STYLES = `
:root { color-scheme: light dark; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.65; }
body { margin: 0; padding: 2rem 1.25rem; background: #ffffff; color: #0f172a; }
main { max-width: 78ch; margin: 0 auto; }
h1, h2, h3, h4, h5, h6 { line-height: 1.3; margin-top: 1.5em; margin-bottom: 0.6em; }
h1 { font-size: 1.9rem; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.3rem; }
h2 { font-size: 1.5rem; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.25rem; }
pre { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; padding: 1rem; overflow-x: auto; }
code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.875em; }
:not(pre) > code { background: #f1f5f9; padding: 0.15em 0.4em; border-radius: 4px; }
blockquote { border-left: 3px solid #10b981; margin: 1rem 0; padding: 0.4rem 1rem; background: #f8fafc; color: #334155; }
table { width: 100%; border-collapse: collapse; margin: 1rem 0; }
th, td { border: 1px solid #cbd5e1; padding: 0.5rem 0.75rem; text-align: left; }
th { background: #f1f5f9; }
img, svg { max-width: 100%; height: auto; }
.md-alert { border-left: 4px solid #3b82f6; background: #eff6ff; padding: 0.75rem 1rem; border-radius: 0 6px 6px 0; margin: 1rem 0; }
.md-alert-tip { border-color: #10b981; background: #ecfdf5; }
.md-alert-important { border-color: #8b5cf6; background: #f5f3ff; }
.md-alert-warning { border-color: #f59e0b; background: #fffbeb; }
.md-alert-caution { border-color: #ef4444; background: #fef2f2; }
.md-alert-title { font-weight: 700; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 0.25rem; }
[data-no-print="true"], [data-mermaid-toolbar="true"] { display: none !important; }
@media (prefers-color-scheme: dark) {
  body { background: #181825; color: #cdd6f4; }
  h1, h2 { border-color: #313244; }
  pre, :not(pre) > code, th { background: #252538; border-color: #313244; }
  td { border-color: #313244; }
  blockquote { background: #252538; color: #9399b2; }
  .md-alert { background: rgba(137, 180, 250, 0.12); border-color: #89b4fa; }
  .md-alert-tip { background: rgba(166, 227, 161, 0.12); border-color: #a6e3a1; }
  .md-alert-important { background: rgba(203, 166, 247, 0.12); border-color: #cba6f7; }
  .md-alert-warning { background: rgba(249, 226, 175, 0.12); border-color: #f9e2af; }
  .md-alert-caution { background: rgba(243, 139, 168, 0.12); border-color: #f38ba8; }
}
@media print {
  body { background: #ffffff !important; color: #0f172a !important; padding: 0; }
}
`.trim();

/**
 * Exports a rendered Markdown preview DOM/HTML string as a standalone `.html` file.
 */
export function exportMarkdownAsHtml(
  renderedHtml: string,
  baseFileName = "document",
): void {
  const safeName = sanitizeTabName(baseFileName, "document");
  const fileName = resolveExportFileName(safeName, "html");

  const docHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeTitle(safeName)}</title>
  <style>${STANDALONE_HTML_STYLES}</style>
</head>
<body>
  <main class="markdown-preview">
${renderedHtml}
  </main>
</body>
</html>
`;

  const blob = new Blob([docHtml], { type: "text/html;charset=utf-8" });
  triggerFileDownload(blob, fileName);
}
