import {
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  type CompletionSource,
} from "@codemirror/autocomplete";

const LATEX_ENV_NAMES = [
  "equation",
  "equation*",
  "align",
  "align*",
  "gather",
  "gather*",
  "multline",
  "multline*",
  "cases",
  "pmatrix",
  "bmatrix",
  "vmatrix",
  "itemize",
  "enumerate",
  "tabular",
  "figure",
  "table",
  "abstract",
  "quote",
  "quotation",
  "verbatim",
  "lstlisting",
  "theorem",
  "lemma",
  "proposition",
  "corollary",
  "definition",
  "remark",
  "example",
  "proof",
  "center",
  "flushleft",
  "flushright",
] as const;

const LATEX_ENV_COMPLETIONS: readonly Completion[] = LATEX_ENV_NAMES.map(
  (env) => {
    if (env === "tabular") {
      return snippetCompletion(
        "tabular}{#{l|c|r}}\n  \\toprule\n  #{Col 1} & #{Col 2} & #{Col 3} \\\\\n  \\midrule\n  #{a} & #{b} & #{c} \\\\\n  \\bottomrule\n\\end{tabular}",
        { label: env, type: "class", detail: "Table environment", boost: 9 },
      );
    }
    if (env === "itemize" || env === "enumerate") {
      return snippetCompletion(`${env}}\n  \\item #{}\n\\end{${env}}`, {
        label: env,
        type: "class",
        detail: "List environment",
        boost: 9,
      });
    }
    if (env === "figure") {
      return snippetCompletion(
        "figure}\n  \\centering\n  \\includegraphics{#{url}}\n  \\caption{#{Caption}}\n  \\label{fig:#{key}}\n\\end{figure}",
        { label: env, type: "class", detail: "Figure float", boost: 8 },
      );
    }
    return snippetCompletion(`${env}}\n  #{}\n\\end{${env}}`, {
      label: env,
      type: "class",
      detail: "LaTeX environment",
      boost: env === "equation" || env === "align" ? 9 : 7,
    });
  },
);

const LATEX_TEXT_COMPLETIONS: readonly Completion[] = [
  snippetCompletion("\\section{#{Title}}", { label: "\\section", type: "keyword", detail: "Section heading", boost: 10 }),
  snippetCompletion("\\section*{#{Title}}", { label: "\\section*", type: "keyword", detail: "Unnumbered section", boost: 8 }),
  snippetCompletion("\\subsection{#{Title}}", { label: "\\subsection", type: "keyword", detail: "Subsection heading", boost: 9 }),
  snippetCompletion("\\subsubsection{#{Title}}", { label: "\\subsubsection", type: "keyword", detail: "Subsubsection heading", boost: 8 }),
  snippetCompletion("\\paragraph{#{Title}}", { label: "\\paragraph", type: "keyword", detail: "Paragraph heading", boost: 6 }),
  snippetCompletion("\\textbf{#{text}}", { label: "\\textbf", type: "function", detail: "Bold text", boost: 9 }),
  snippetCompletion("\\textit{#{text}}", { label: "\\textit", type: "function", detail: "Italic text", boost: 9 }),
  snippetCompletion("\\emph{#{text}}", { label: "\\emph", type: "function", detail: "Emphasized text", boost: 8 }),
  snippetCompletion("\\underline{#{text}}", { label: "\\underline", type: "function", detail: "Underline text", boost: 7 }),
  snippetCompletion("\\texttt{#{code}}", { label: "\\texttt", type: "function", detail: "Monospace text", boost: 8 }),
  snippetCompletion("\\textsc{#{text}}", { label: "\\textsc", type: "function", detail: "Small caps", boost: 6 }),
  snippetCompletion("\\begin{#{equation}}\n  #{}\n\\end{#{equation}}", { label: "\\begin", type: "keyword", detail: "Begin environment", boost: 9 }),
  snippetCompletion("\\href{#{https://}}{#{label}}", { label: "\\href", type: "function", detail: "Hyperlink", boost: 8 }),
  snippetCompletion("\\url{#{https://}}", { label: "\\url", type: "function", detail: "URL link", boost: 7 }),
  snippetCompletion("\\includegraphics{#{url}}", { label: "\\includegraphics", type: "function", detail: "Insert image", boost: 7 }),
  snippetCompletion("\\footnote{#{note}}", { label: "\\footnote", type: "function", detail: "Footnote", boost: 7 }),
  snippetCompletion("\\label{#{key}}", { label: "\\label", type: "function", detail: "Anchor label", boost: 8 }),
  snippetCompletion("\\ref{#{key}}", { label: "\\ref", type: "function", detail: "Cross-reference", boost: 8 }),
  snippetCompletion("\\eqref{#{eq:key}}", { label: "\\eqref", type: "function", detail: "Equation reference", boost: 8 }),
  snippetCompletion("\\usepackage{#{package}}", { label: "\\usepackage", type: "keyword", detail: "Import package", boost: 7 }),
  snippetCompletion("\\newcommand{\\#{cmd}}{#{definition}}", { label: "\\newcommand", type: "keyword", detail: "Define macro", boost: 7 }),
  snippetCompletion("\\caption{#{Caption text}}", { label: "\\caption", type: "function", detail: "Figure/table caption", boost: 7 }),
  { label: "\\tableofcontents", type: "keyword", detail: "Insert TOC", boost: 6 },
  { label: "\\maketitle", type: "keyword", detail: "Render document title", boost: 6 },
  { label: "\\centering", type: "keyword", detail: "Center float content", boost: 6 },
  { label: "\\item", type: "keyword", detail: "List item", boost: 8 },
  { label: "\\today", type: "constant", detail: "Current date", boost: 6 },
  { label: "\\LaTeX{}", type: "constant", detail: "LaTeX logo", boost: 7 },
  { label: "\\TeX{}", type: "constant", detail: "TeX logo", boost: 6 },
  { label: "\\dots", type: "constant", detail: "Ellipsis …", boost: 6 },
  { label: "\\toprule", type: "keyword", detail: "Booktabs top rule", boost: 6 },
  { label: "\\midrule", type: "keyword", detail: "Booktabs mid rule", boost: 6 },
  { label: "\\bottomrule", type: "keyword", detail: "Booktabs bottom rule", boost: 6 },
  { label: "\\hline", type: "keyword", detail: "Horizontal table rule", boost: 6 },
];

const LATEX_MATH_COMPLETIONS: readonly Completion[] = [
  snippetCompletion("\\frac{#{num}}{#{den}}", { label: "\\frac", type: "function", detail: "Fraction", boost: 10 }),
  snippetCompletion("\\sqrt{#{x}}", { label: "\\sqrt", type: "function", detail: "Square root", boost: 10 }),
  snippetCompletion("\\sqrt[#{n}]{#{x}}", { label: "\\sqrt[n]", type: "function", detail: "nth root", boost: 8 }),
  snippetCompletion("\\sum_{#{i=1}}^{#{n}}", { label: "\\sum", type: "function", detail: "Summation", boost: 10 }),
  snippetCompletion("\\prod_{#{i=1}}^{#{n}}", { label: "\\prod", type: "function", detail: "Product", boost: 8 }),
  snippetCompletion("\\int_{#{a}}^{#{b}} #{f(x)}\\,d#{x}", { label: "\\int", type: "function", detail: "Integral", boost: 10 }),
  snippetCompletion("\\lim_{#{x \\to \\infty}}", { label: "\\lim", type: "function", detail: "Limit", boost: 9 }),
  snippetCompletion("\\left(#{}\\right)", { label: "\\left(\\right)", type: "snippet", detail: "Auto-sized parens", boost: 8 }),
  snippetCompletion("\\left[#{}\\right]", { label: "\\left[\\right]", type: "snippet", detail: "Auto-sized brackets", boost: 7 }),
  snippetCompletion("\\mathbb{#{R}}", { label: "\\mathbb", type: "function", detail: "Blackboard bold", boost: 8 }),
  snippetCompletion("\\mathcal{#{L}}", { label: "\\mathcal", type: "function", detail: "Calligraphic letter", boost: 7 }),
  snippetCompletion("\\mathrm{#{d}}", { label: "\\mathrm", type: "function", detail: "Roman upright math", boost: 7 }),
  snippetCompletion("\\text{#{words}}", { label: "\\text", type: "function", detail: "Text inside math", boost: 8 }),
  snippetCompletion("\\begin{cases}\n  #{x} & \\text{if } #{x > 0} \\\\\n  #{0} & \\text{otherwise}\n\\end{cases}", { label: "\\begin{cases}", type: "class", detail: "Piecewise cases", boost: 8 }),
  snippetCompletion("\\begin{pmatrix}\n  #{a} & #{b} \\\\\n  #{c} & #{d}\n\\end{pmatrix}", { label: "\\begin{pmatrix}", type: "class", detail: "Parenthesized matrix", boost: 8 }),
  { label: "\\infty", type: "constant", detail: "∞", boost: 9 },
  { label: "\\partial", type: "constant", detail: "∂", boost: 8 },
  { label: "\\nabla", type: "constant", detail: "∇", boost: 8 },
  { label: "\\alpha", type: "constant", detail: "α", boost: 8 },
  { label: "\\beta", type: "constant", detail: "β", boost: 8 },
  { label: "\\gamma", type: "constant", detail: "γ", boost: 7 },
  { label: "\\delta", type: "constant", detail: "δ", boost: 7 },
  { label: "\\epsilon", type: "constant", detail: "ε", boost: 7 },
  { label: "\\theta", type: "constant", detail: "θ", boost: 8 },
  { label: "\\lambda", type: "constant", detail: "λ", boost: 8 },
  { label: "\\mu", type: "constant", detail: "μ", boost: 7 },
  { label: "\\pi", type: "constant", detail: "π", boost: 9 },
  { label: "\\sigma", type: "constant", detail: "σ", boost: 8 },
  { label: "\\phi", type: "constant", detail: "φ", boost: 7 },
  { label: "\\omega", type: "constant", detail: "ω", boost: 7 },
  { label: "\\Delta", type: "constant", detail: "Δ", boost: 7 },
  { label: "\\Sigma", type: "constant", detail: "Σ", boost: 7 },
  { label: "\\Omega", type: "constant", detail: "Ω", boost: 7 },
  { label: "\\approx", type: "operator", detail: "≈", boost: 7 },
  { label: "\\neq", type: "operator", detail: "≠", boost: 7 },
  { label: "\\leq", type: "operator", detail: "≤", boost: 8 },
  { label: "\\geq", type: "operator", detail: "≥", boost: 8 },
  { label: "\\cdot", type: "operator", detail: "·", boost: 8 },
  { label: "\\times", type: "operator", detail: "×", boost: 8 },
  { label: "\\in", type: "operator", detail: "∈", boost: 8 },
  { label: "\\notin", type: "operator", detail: "∉", boost: 6 },
  { label: "\\subset", type: "operator", detail: "⊂", boost: 6 },
  { label: "\\forall", type: "operator", detail: "∀", boost: 6 },
  { label: "\\exists", type: "operator", detail: "∃", boost: 6 },
  { label: "\\to", type: "operator", detail: "→", boost: 8 },
  { label: "\\implies", type: "operator", detail: "⇒", boost: 7 },
  { label: "\\equiv", type: "operator", detail: "≡", boost: 6 },
  { label: "\\nonumber", type: "keyword", detail: "Suppress equation number", boost: 7 },
];

const MATH_ENVS = new Set([
  "equation",
  "equation*",
  "align",
  "align*",
  "gather",
  "gather*",
  "multline",
  "multline*",
  "cases",
  "pmatrix",
  "bmatrix",
  "vmatrix",
]);

/**
 * Collects all `\label{...}` keys declared anywhere in the document.
 */
export function collectLatexLabels(docText: string): string[] {
  const labels = new Set<string>();
  const re = /\\label\s*\{([^}]+)\}/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(docText)) !== null) {
    const key = match[1].trim();
    if (key) labels.add(key);
  }
  return Array.from(labels);
}

/**
 * Lightweight heuristic checking whether the cursor sits inside LaTeX math mode.
 */
export function isInsideLatexMath(textBeforeCursor: string): boolean {
  // Check math environments first
  const envStack: string[] = [];
  const envRe = /\\(begin|end)\{([^}]+)\}/g;
  let match: RegExpExecArray | null;
  while ((match = envRe.exec(textBeforeCursor)) !== null) {
    if (match[1] === "begin") {
      envStack.push(match[2].trim());
    } else if (envStack.length > 0) {
      envStack.pop();
    }
  }
  if (envStack.some((env) => MATH_ENVS.has(env))) {
    return true;
  }

  // Check \[ ... \] and \( ... \)
  const lastOpenBracket = textBeforeCursor.lastIndexOf("\\[");
  const lastCloseBracket = textBeforeCursor.lastIndexOf("\\]");
  if (lastOpenBracket > lastCloseBracket) return true;

  const lastOpenParen = textBeforeCursor.lastIndexOf("\\(");
  const lastCloseParen = textBeforeCursor.lastIndexOf("\\)");
  if (lastOpenParen > lastCloseParen) return true;

  // Check $$ pairs
  const doubleDollarCount = (textBeforeCursor.match(/(?<!\\)\$\$/g) ?? []).length;
  if (doubleDollarCount % 2 === 1) return true;

  // Check unescaped single $ on current line
  const lastNewline = textBeforeCursor.lastIndexOf("\n");
  const currentLine = textBeforeCursor.slice(lastNewline + 1);
  let singleCount = 0;
  for (let i = 0; i < currentLine.length; i++) {
    if (currentLine[i] === "$" && currentLine[i - 1] !== "\\") {
      if (currentLine[i + 1] === "$") {
        i++; // Skip $$
        continue;
      }
      singleCount++;
    }
  }
  return singleCount % 2 === 1;
}

/**
 * Context-aware zero-dependency CompletionSource for standalone `.tex` tabs:
 * - Dynamic `\label` keys inside `\ref{...}`, `\eqref{...}`, `\pageref{...}`
 * - Environment snippets inside `\begin{...}` (auto-inserts matching `\end{...}`)
 * - Math vs text command prioritization based on cursor context
 */
export const latexCompletionSource: CompletionSource = (
  context: CompletionContext,
): CompletionResult | null => {
  const textBefore = context.state.doc.sliceString(0, context.pos);

  // 1. Dynamic \ref{...} / \eqref{...} / \pageref{...} label lookup
  const refMatch = context.matchBefore(/\\(?:eq|page)?ref\s*\{[A-Za-z0-9_.:-]*$/);
  if (refMatch) {
    const braceIdx = refMatch.text.lastIndexOf("{");
    const labels = collectLatexLabels(context.state.doc.toString());
    if (labels.length === 0) return null;
    return {
      from: refMatch.from + braceIdx + 1,
      options: labels.map((label) => ({
        label,
        type: "variable",
        detail: "Document label",
        boost: 10,
      })),
      validFor: /^[A-Za-z0-9_.:-]*$/,
    };
  }

  // 2. Environment name completion inside \begin{...}
  const envMatch = context.matchBefore(/\\begin\s*\{[A-Za-z*]*$/);
  if (envMatch) {
    const braceIdx = envMatch.text.lastIndexOf("{");
    return {
      from: envMatch.from + braceIdx + 1,
      options: [...LATEX_ENV_COMPLETIONS],
      validFor: /^[A-Za-z*]*$/,
    };
  }

  // 3. Command completion after `\`
  const cmdMatch = context.matchBefore(/\\[A-Za-z*]*$/);
  if (cmdMatch) {
    const inMath = isInsideLatexMath(textBefore.slice(0, cmdMatch.from));
    const options = inMath
      ? [...LATEX_MATH_COMPLETIONS, ...LATEX_TEXT_COMPLETIONS.map((c) => ({ ...c, boost: (c.boost ?? 0) - 5 }))]
      : [...LATEX_TEXT_COMPLETIONS, ...LATEX_MATH_COMPLETIONS.map((c) => ({ ...c, boost: (c.boost ?? 0) - 5 }))];
    return {
      from: cmdMatch.from,
      options,
      validFor: /^\\[A-Za-z*]*$/,
    };
  }

  if (context.explicit) {
    const inMath = isInsideLatexMath(textBefore);
    return {
      from: context.pos,
      options: inMath
        ? [...LATEX_MATH_COMPLETIONS]
        : [...LATEX_TEXT_COMPLETIONS],
    };
  }

  return null;
};
