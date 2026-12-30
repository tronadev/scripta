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

export interface KatexRenderOutput {
  html: string;
  error: string | null;
}

/**
 * Renders a LaTeX math expression and reports any KaTeX syntax error
 * without throwing. Uses `throwOnError: false` fallback so KaTeX still
 * highlights the offending token inline.
 */
export function renderKatexWithDiagnostics(
  katex: KatexModule,
  math: string,
  displayMode: boolean,
  macros?: Record<string, string>,
): KatexRenderOutput {
  const trimmed = math.trim();
  const baseOptions = {
    displayMode,
    output: "htmlAndMathml" as const,
    ...(macros && Object.keys(macros).length > 0 ? { macros } : {}),
  };

  try {
    return {
      html: katex.renderToString(trimmed, {
        ...baseOptions,
        throwOnError: true,
      }),
      error: null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    try {
      return {
        html: katex.renderToString(trimmed, {
          ...baseOptions,
          throwOnError: false,
        }),
        error: message,
      };
    } catch {
      return {
        html: `<span class="katex-error text-[var(--status-danger-text)] font-mono text-xs" title="${escapeHtml(message)}">${escapeHtml(math)}</span>`,
        error: message,
      };
    }
  }
}

/**
 * Renders a LaTeX math expression using an already-loaded KaTeX instance.
 */
export function renderKatexExpression(
  katex: KatexModule,
  math: string,
  displayMode: boolean,
  macros?: Record<string, string>,
): string {
  return renderKatexWithDiagnostics(katex, math, displayMode, macros).html;
}
