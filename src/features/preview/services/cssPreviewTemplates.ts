export interface CssTemplatePreset {
  id: string;
  name: string;
  html: string;
}

export const DEFAULT_CSS_TEMPLATE_ID = "card";

export const CSS_TEMPLATE_PRESETS: readonly CssTemplatePreset[] = [
  {
    id: "card",
    name: "Card & Media",
    html: `<div class="card">
  <div class="card-header">
    <span class="tag">Featured</span>
    <h3>Interactive CSS Component</h3>
  </div>
  <div class="card-body">
    <p>Style this card directly by editing your CSS file on the left!</p>
    <div class="meta">
      <span>★ 4.9 Rating</span>
      <span>• Updated Today</span>
    </div>
  </div>
  <div class="card-footer">
    <button class="btn">Explore More</button>
  </div>
</div>`,
  },
  {
    id: "buttons",
    name: "Buttons & Badges",
    html: `<div class="container">
  <h2>Button Showcase</h2>
  <div class="row">
    <button class="btn btn-primary">Primary Button</button>
    <button class="btn btn-secondary">Secondary</button>
    <button class="btn btn-outline">Outline</button>
  </div>
  <div class="row">
    <span class="badge badge-success">Active</span>
    <span class="badge badge-warning">Pending</span>
    <span class="badge badge-danger">Error</span>
  </div>
</div>`,
  },
  {
    id: "typography",
    name: "Typography Article",
    html: `<article class="article">
  <h1>The Beauty of CSS Typography</h1>
  <p class="lead">Design is not just what it looks like and feels like. Design is how it works.</p>
  <p>Customize headings, font pairings, line heights, and blockquotes in realtime.</p>
  <blockquote>"Simplicity is the soul of efficiency."</blockquote>
  <a href="#" class="link">Read complete guide &rarr;</a>
</article>`,
  },
  {
    id: "canvas",
    name: "Clean Canvas",
    html: `<div class="canvas">
  <div class="box">
    <span>#box</span>
  </div>
</div>`,
  },
];

export function getCssTemplateById(templateId: string): CssTemplatePreset {
  return (
    CSS_TEMPLATE_PRESETS.find((t) => t.id === templateId) ??
    CSS_TEMPLATE_PRESETS[0]
  );
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function indentLines(text: string, spaces: number): string {
  const pad = " ".repeat(spaces);
  return text
    .split("\n")
    .map((line) => (line.trim().length > 0 ? `${pad}${line}` : ""))
    .join("\n");
}

/**
 * Wraps an HTML fragment into a full HTML5 document linked to the given CSS file
 * via `<link rel="stylesheet" href="...">` so both tabs stay live-synced inside a TabGroup.
 */
export function buildDetachedHtmlDocument(
  templateHtml: string,
  cssFilename: string,
): string {
  const safeHref = escapeHtmlAttr(cssFilename);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CSS Target Preview</title>
  <link rel="stylesheet" href="${safeHref}" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: #0f172a;
      color: #e2e8f0;
    }
  </style>
</head>
<body>
${indentLines(templateHtml.trim(), 2)}
</body>
</html>
`;
}
