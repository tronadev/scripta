type KatexModule = typeof import("katex").default;

let katexLoadPromise: Promise<KatexModule> | null = null;

/**
 * Lazy-loads KaTeX and its stylesheet once on demand.
 * Keeps KaTeX completely out of the critical bundle and Markdown chunk
 * for documents that contain no math expressions.
 */
export function loadKatex(): Promise<KatexModule> {
  if (!katexLoadPromise) {
    katexLoadPromise = Promise.all([
      import("katex"),
      import("katex/dist/katex.min.css"),
    ])
      .then(([mod]) => mod.default)
      .catch((err) => {
        katexLoadPromise = null;
        throw err;
      });
  }
  return katexLoadPromise;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Renders a LaTeX math expression using an already-loaded KaTeX instance.
 */
export function renderKatexExpression(
  katex: KatexModule,
  math: string,
  displayMode: boolean,
): string {
  try {
    return katex.renderToString(math.trim(), {
      displayMode,
      throwOnError: false,
      output: "htmlAndMathml",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return `<span class="katex-error text-[var(--status-danger-text)] font-mono text-xs" title="${escapeHtml(message)}">${escapeHtml(math)}</span>`;
  }
}
