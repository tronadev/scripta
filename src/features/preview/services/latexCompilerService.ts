import DOMPurify from "dompurify";
import { loadKatex, renderKatexWithDiagnostics } from "./katexLoader";
import {
  computeLineOffsets,
  createHeadingSlugifier,
  expandTextMacros,
  extractMacroDefinitions,
  findMatchingEnvEnd,
  isEscaped,
  offsetToLine,
  readBalancedGroup,
  skipWhitespace,
  splitTopLevel,
  stripLatexComments,
  type ExtractedMacros,
} from "./latex/latexScanner";
import type {
  KatexModule,
  LatexCompileOptions,
  LatexDiagnostic,
  LatexHeadingItem,
  LatexRenderResult,
} from "./latex/latexTypes";

export type {
  LatexCompileOptions,
  LatexDiagnostic,
  LatexFontFamily,
  LatexHeadingItem,
  LatexPaperLayout,
  LatexRenderResult,
  LatexScrollSyncMode,
} from "./latex/latexTypes";

interface LabelTarget {
  id: string;
  /** Formatted display text (e.g. "1.2", "(1)", "1"). */
  label: string;
  kind: "section" | "equation" | "figure" | "table" | "theorem";
}

interface FootnoteEntry {
  num: number;
  html: string;
}

interface CompilerContext {
  katex: KatexModule | null;
  macros: ExtractedMacros;
  numberSections: boolean;
  numberEquations: boolean;
  lineOffsets: readonly number[];
  baseOffset: number;
  blockPlaceholders: Map<string, string>;
  inlinePlaceholders: Map<string, string>;
  blockCounter: number;
  inlineCounter: number;
  labels: Map<string, LabelTarget>;
  headings: LatexHeadingItem[];
  footnotes: FootnoteEntry[];
  diagnostics: LatexDiagnostic[];
  slugify: (raw: string) => string;
  sectionCounters: [number, number, number];
  equationCounter: number;
  figureCounter: number;
  tableCounter: number;
  theoremCounter: number;
}

const MATHML_TAGS = [
  "math",
  "annotation",
  "semantics",
  "mtext",
  "mn",
  "mo",
  "mi",
  "mspace",
  "mover",
  "munder",
  "munderover",
  "msubsup",
  "msup",
  "msub",
  "mfrac",
  "mroot",
  "msqrt",
  "mtable",
  "mtr",
  "mtd",
  "mrow",
  "mpadded",
  "mstyle",
  "menclose",
];

const EXTRA_ALLOWED_ATTRS = [
  "xmlns",
  "display",
  "mathvariant",
  "columnalign",
  "rowalign",
  "data-source-line",
  "data-ref-key",
  "data-latex-env",
  "aria-label",
  "aria-hidden",
  "role",
  "target",
  "rel",
  "loading",
];

const MATH_ENV_NAMES = new Set([
  "equation",
  "equation*",
  "align",
  "align*",
  "gather",
  "gather*",
  "multline",
  "multline*",
]);

const VERBATIM_ENV_NAMES = new Set(["verbatim", "lstlisting"]);

const THEOREM_ENV_TITLES: Readonly<Record<string, string>> = {
  theorem: "Theorem",
  lemma: "Lemma",
  proposition: "Proposition",
  corollary: "Corollary",
  definition: "Definition",
  remark: "Remark",
  example: "Example",
};

const LATEX_LOGO_HTML =
  '<span class="latex-logo" aria-label="LaTeX">L<sup class="latex-a">A</sup>T<sub class="latex-e">E</sub>X</span>';
const TEX_LOGO_HTML =
  '<span class="latex-logo" aria-label="TeX">T<sub class="latex-e">E</sub>X</span>';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeAttr(text: string): string {
  return escapeHtml(text);
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function addBlockPlaceholder(ctx: CompilerContext, html: string): string {
  const key = `@@LATEX_BLK_${ctx.blockCounter++}@@`;
  ctx.blockPlaceholders.set(key, html);
  return `\n\n${key}\n\n`;
}

function addInlinePlaceholder(ctx: CompilerContext, html: string): string {
  const key = `@@LATEX_INL_${ctx.inlineCounter++}@@`;
  ctx.inlinePlaceholders.set(key, html);
  return key;
}

function sanitizeUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (/^(?:javascript|vbscript|data):/i.test(trimmed)) return null;
  return encodeURI(trimmed);
}

function renderMathWithCtx(
  ctx: CompilerContext,
  math: string,
  displayMode: boolean,
  line: number,
): string {
  if (!ctx.katex) {
    return `<span class="${displayMode ? "latex-math-fallback-block" : "latex-math-fallback"}">${escapeHtml(math.trim())}</span>`;
  }
  const { html, error } = renderKatexWithDiagnostics(
    ctx.katex,
    math,
    displayMode,
    ctx.macros.katexMacros,
  );
  if (error) {
    ctx.diagnostics.push({
      message: `Math error (line ${line}): ${error}`,
      line,
      source: math.trim().slice(0, 80),
    });
  }
  return html;
}

/**
 * Extracts a single command's balanced `{...}` argument from `src` (first occurrence).
 */
function extractPreambleArg(preamble: string, command: string): string | null {
  const re = new RegExp(`\\\\${command}\\s*\\{`);
  const match = re.exec(preamble);
  if (!match) return null;
  const openIdx = match.index + match[0].length - 1;
  const group = readBalancedGroup(preamble, openIdx, "{", "}");
  return group ? group.content.trim() : null;
}

/**
 * Tokenizes inline & display math expressions inside `src`, storing rendered
 * HTML in `ctx` placeholders while leaving escaped `\$` intact.
 */
function protectMath(
  src: string,
  ctx: CompilerContext,
  absOffset: number,
): string {
  let out = "";
  let i = 0;

  while (i < src.length) {
    const ch = src[i];

    // Display math: \[ ... \]
    if (ch === "\\" && src[i + 1] === "[" && !isEscaped(src, i)) {
      const closeIdx = src.indexOf("\\]", i + 2);
      if (closeIdx !== -1) {
        const math = src.slice(i + 2, closeIdx);
        const line = offsetToLine(ctx.lineOffsets, absOffset + i);
        const rendered = renderMathWithCtx(ctx, math, true, line);
        out += addBlockPlaceholder(
          ctx,
          `<div class="latex-math-block" data-source-line="${line}">${rendered}</div>`,
        );
        i = closeIdx + 2;
        continue;
      }
    }

    // Inline math: \( ... \)
    if (ch === "\\" && src[i + 1] === "(" && !isEscaped(src, i)) {
      const closeIdx = src.indexOf("\\)", i + 2);
      if (closeIdx !== -1) {
        const math = src.slice(i + 2, closeIdx);
        const line = offsetToLine(ctx.lineOffsets, absOffset + i);
        const rendered = renderMathWithCtx(ctx, math, false, line);
        out += addInlinePlaceholder(
          ctx,
          `<span class="latex-math-inline">${rendered}</span>`,
        );
        i = closeIdx + 2;
        continue;
      }
    }

    // Display math: $$ ... $$
    if (ch === "$" && src[i + 1] === "$" && !isEscaped(src, i)) {
      const closeIdx = src.indexOf("$$", i + 2);
      if (closeIdx !== -1) {
        const math = src.slice(i + 2, closeIdx);
        const line = offsetToLine(ctx.lineOffsets, absOffset + i);
        const rendered = renderMathWithCtx(ctx, math, true, line);
        out += addBlockPlaceholder(
          ctx,
          `<div class="latex-math-block" data-source-line="${line}">${rendered}</div>`,
        );
        i = closeIdx + 2;
        continue;
      }
    }

    // Inline math: $ ... $ (single line, skips escaped \$)
    if (ch === "$" && !isEscaped(src, i)) {
      let closeIdx = -1;
      for (let j = i + 1; j < src.length; j++) {
        if (src[j] === "\n") break;
        if (src[j] === "$" && !isEscaped(src, j)) {
          closeIdx = j;
          break;
        }
      }
      if (closeIdx !== -1 && closeIdx > i + 1) {
        const math = src.slice(i + 1, closeIdx);
        const line = offsetToLine(ctx.lineOffsets, absOffset + i);
        const rendered = renderMathWithCtx(ctx, math, false, line);
        out += addInlinePlaceholder(
          ctx,
          `<span class="latex-math-inline">${rendered}</span>`,
        );
        i = closeIdx + 1;
        continue;
      }
    }

    out += ch;
    i++;
  }

  return out;
}

/**
 * Extracts all `\label{...}` keys from a fragment and returns cleaned content + keys.
 */
function extractLabels(src: string): { cleaned: string; keys: string[] } {
  const keys: string[] = [];
  let cleaned = "";
  let i = 0;

  while (i < src.length) {
    if (src.startsWith("\\label", i) && !isEscaped(src, i)) {
      const after = skipWhitespace(src, i + 6);
      const group = readBalancedGroup(src, after, "{", "}");
      if (group) {
        const key = group.content.trim();
        if (key) keys.push(key);
        i = group.endIndex;
        continue;
      }
    }
    cleaned += src[i];
    i++;
  }

  return { cleaned, keys };
}

/**
 * Renders a math environment (`equation[*]`, `align[*]`, `gather[*]`, `multline[*]`)
 * preserving valid KaTeX syntax and applying deterministic numbering.
 */
function renderMathEnvironment(
  envName: string,
  rawBody: string,
  line: number,
  ctx: CompilerContext,
): string {
  const isStarred = envName.endsWith("*");
  const baseEnv = isStarred ? envName.slice(0, -1) : envName;
  const hasSuppress = /\\(?:nonumber|notag)\b/.test(rawBody);
  const shouldNumber = ctx.numberEquations && !isStarred && !hasSuppress;

  const { cleaned: withoutLabels, keys } = extractLabels(rawBody);
  const cleanedMath = withoutLabels.replace(/\\(?:nonumber|notag)\b/g, "").trim();

  // Map unsupported KaTeX environments (`multline` -> `gathered`) and pass starred
  // forms to KaTeX so numbering is controlled cleanly by Scripta.
  const katexEnv =
    baseEnv === "multline"
      ? "gathered"
      : baseEnv === "equation"
        ? "equation*"
        : `${baseEnv}*`;

  const katexSource = `\\begin{${katexEnv}}\n${cleanedMath}\n\\end{${katexEnv}}`;
  const rendered = renderMathWithCtx(ctx, katexSource, true, line);

  if (shouldNumber) {
    const eqNum = ++ctx.equationCounter;
    const id = `eq-${eqNum}`;
    const display = `(${eqNum})`;
    for (const key of keys) {
      ctx.labels.set(key, { id, label: display, kind: "equation" });
    }
    return `<div id="${id}" class="latex-eq-row" data-source-line="${line}" data-latex-env="${escapeAttr(envName)}"><div class="latex-eq-math">${rendered}</div><span class="latex-eq-num">${display}</span></div>`;
  }

  const anchorId = keys.length > 0 ? `eq-ref-${ctx.slugify(keys[0])}` : "";
  for (const key of keys) {
    ctx.labels.set(key, {
      id: anchorId || `line-${line}`,
      label: "*",
      kind: "equation",
    });
  }
  const idAttr = anchorId ? ` id="${anchorId}"` : "";
  return `<div${idAttr} class="latex-math-block" data-source-line="${line}" data-latex-env="${escapeAttr(envName)}">${rendered}</div>`;
}

/**
 * Parses column alignments (`l`, `c`, `r`) from a tabular column spec such as `{|l|c|r|}`.
 */
function parseTabularAlignments(spec: string): Array<"left" | "center" | "right"> {
  const aligns: Array<"left" | "center" | "right"> = [];
  for (let i = 0; i < spec.length; i++) {
    const ch = spec[i];
    if (ch === "l" || ch === "p" || ch === "m") aligns.push("left");
    else if (ch === "c") aligns.push("center");
    else if (ch === "r" || ch === "b") aligns.push("right");
  }
  return aligns;
}

function renderTabular(
  colSpec: string,
  rawBody: string,
  line: number,
  ctx: CompilerContext,
): string {
  const aligns = parseTabularAlignments(colSpec);
  const rawRows = splitTopLevel(rawBody.trim(), "\\\\");
  const ruleRe = /\\(?:hline|toprule|midrule|bottomrule|cline\{[^}]*\})/g;

  const hasMidrule = /\\(?:midrule|hline)/.test(rawBody);
  const rows: Array<{ cells: string[]; ruleAfter: boolean }> = [];

  for (let r = 0; r < rawRows.length; r++) {
    const rawRow = rawRows[r];
    const cleanedRow = rawRow.replace(ruleRe, "").trim();
    if (!cleanedRow) continue;
    const ruleAfter = r < rawRows.length - 1 && ruleRe.test(rawRows[r + 1]);
    ruleRe.lastIndex = 0;
    const cells = splitTopLevel(cleanedRow, "&").map((c) => c.trim());
    rows.push({ cells, ruleAfter });
  }

  const hasHeader = rows.length > 1 && (hasMidrule || rawBody.includes("\\toprule"));

  const renderRow = (cells: string[], isHeader: boolean, extraBorder: boolean) => {
    const tag = isHeader ? "th" : "td";
    const cellsHtml = cells
      .map((cell, idx) => {
        const align = aligns[idx] ?? "left";
        const content = processInline(cell, ctx, 0);
        return `<${tag} style="text-align:${align}">${content}</${tag}>`;
      })
      .join("");
    return `<tr class="${extraBorder ? "latex-tr-ruled" : ""}">${cellsHtml}</tr>`;
  };

  let thead = "";
  let bodyStart = 0;
  if (hasHeader) {
    thead = `<thead>${renderRow(rows[0].cells, true, false)}</thead>`;
    bodyStart = 1;
  }

  const tbodyRows = rows
    .slice(bodyStart)
    .map((r) => renderRow(r.cells, false, r.ruleAfter))
    .join("");

  return `<div class="latex-table-wrap" data-source-line="${line}"><table class="latex-tabular">${thead}<tbody>${tbodyRows}</tbody></table></div>`;
}

function renderList(
  envName: "itemize" | "enumerate",
  rawBody: string,
  line: number,
  ctx: CompilerContext,
  innerAbsOffset: number,
  emitLineAnchors: boolean,
): string {
  const tag = envName === "enumerate" ? "ol" : "ul";
  const cls = envName === "enumerate" ? "latex-enumerate" : "latex-itemize";

  // Split only on top-level \item tokens (depth 0 across nested list environments)
  const items: Array<{ customLabel?: string; body: string; itemLine: number }> = [];
  let depth = 0;
  let currentBodyStart = -1;
  let currentLabel: string | undefined;
  let currentItemLine = line;

  for (let i = 0; i < rawBody.length; i++) {
    if (rawBody.startsWith("\\begin{", i) && !isEscaped(rawBody, i)) {
      depth++;
      i += 6;
      continue;
    }
    if (rawBody.startsWith("\\end{", i) && !isEscaped(rawBody, i)) {
      depth = Math.max(0, depth - 1);
      i += 4;
      continue;
    }
    if (
      depth === 0 &&
      rawBody.startsWith("\\item", i) &&
      !isEscaped(rawBody, i) &&
      !/[A-Za-z]/.test(rawBody[i + 5] || "")
    ) {
      if (currentBodyStart !== -1) {
        items.push({
          customLabel: currentLabel,
          body: rawBody.slice(currentBodyStart, i).trim(),
          itemLine: currentItemLine,
        });
      }
      currentItemLine = offsetToLine(ctx.lineOffsets, innerAbsOffset + i);
      let cursor = skipWhitespace(rawBody, i + 5);
      currentLabel = undefined;
      if (rawBody[cursor] === "[") {
        const lbl = readBalancedGroup(rawBody, cursor, "[", "]");
        if (lbl) {
          currentLabel = lbl.content.trim();
          cursor = lbl.endIndex;
        }
      }
      currentBodyStart = cursor;
      i = cursor - 1;
    }
  }

  if (currentBodyStart !== -1) {
    items.push({
      customLabel: currentLabel,
      body: rawBody.slice(currentBodyStart).trim(),
      itemLine: currentItemLine,
    });
  }

  const itemsHtml = items
    .map((item) => {
      const inner = compileBlocks(item.body, ctx, 0, false);
      const liLineAttr = emitLineAnchors ? ` data-source-line="${item.itemLine}"` : "";
      if (item.customLabel !== undefined) {
        const lblHtml = processInline(item.customLabel, ctx, 0);
        return `<li class="latex-item-custom"${liLineAttr}><span class="latex-item-label">${lblHtml}</span>${inner}</li>`;
      }
      return `<li${liLineAttr}>${inner}</li>`;
    })
    .join("");

  const listLineAttr = emitLineAnchors ? ` data-source-line="${line}"` : "";
  return `<${tag} class="${cls}"${listLineAttr}>${itemsHtml}</${tag}>`;
}

function renderFigureOrTableFloat(
  kind: "figure" | "table",
  rawBody: string,
  line: number,
  ctx: CompilerContext,
): string {
  const { cleaned: noLabel, keys } = extractLabels(rawBody);
  const captionText = extractPreambleArg(noLabel, "caption");

  let bodyWithoutCaption = noLabel;
  if (captionText !== null) {
    const capRe = /\\caption\s*\{/;
    const match = capRe.exec(noLabel);
    if (match) {
      const openIdx = match.index + match[0].length - 1;
      const grp = readBalancedGroup(noLabel, openIdx, "{", "}");
      if (grp) {
        bodyWithoutCaption =
          noLabel.slice(0, match.index) + noLabel.slice(grp.endIndex);
      }
    }
  }

  bodyWithoutCaption = bodyWithoutCaption.replace(/\\centering\b/g, "").trim();

  const num = kind === "figure" ? ++ctx.figureCounter : ++ctx.tableCounter;
  const id = `${kind}-${num}`;
  const labelTitle = kind === "figure" ? "Figure" : "Table";
  for (const key of keys) {
    ctx.labels.set(key, { id, label: String(num), kind });
  }

  const innerHtml = compileBlocks(bodyWithoutCaption, ctx, 0, false);
  const captionHtml =
    captionText !== null
      ? `<figcaption class="latex-caption"><strong>${labelTitle} ${num}:</strong> ${processInline(captionText, ctx, 0)}</figcaption>`
      : "";

  return `<figure id="${id}" class="latex-float latex-${kind}" data-source-line="${line}">${innerHtml}${captionHtml}</figure>`;
}

/**
 * Processes balanced-brace LaTeX inline commands, typography, escapes,
 * footnotes, and cross-reference tokens.
 */
function processInline(
  raw: string,
  ctx: CompilerContext,
  absOffset: number,
): string {
  // Expand simple user text macros first
  const withMacros = expandTextMacros(raw, ctx.macros.definitions);
  // Protect any inline math that wasn't already protected (e.g. title, author, caption)
  const withMath = protectMath(withMacros, ctx, absOffset);

  let out = "";
  let i = 0;

  while (i < withMath.length) {
    // Keep existing inline/block placeholder tokens verbatim
    if (withMath.startsWith("@@LATEX_", i)) {
      const end = withMath.indexOf("@@", i + 8);
      if (end !== -1) {
        out += withMath.slice(i, end + 2);
        i = end + 2;
        continue;
      }
    }

    const ch = withMath[i];

    // Escaped characters & control sequences
    if (ch === "\\") {
      const next = withMath[i + 1];

      // Hard line break \\ or \\[...]
      if (next === "\\") {
        let cursor = i + 2;
        if (withMath[cursor] === "*") cursor++;
        if (withMath[cursor] === "[") {
          const skipGrp = readBalancedGroup(withMath, cursor, "[", "]");
          if (skipGrp) cursor = skipGrp.endIndex;
        }
        out += addInlinePlaceholder(ctx, "<br />");
        i = cursor;
        continue;
      }

      // Single-character LaTeX escapes
      if (next === "%" || next === "&" || next === "$" || next === "_" || next === "#" || next === "{" || next === "}") {
        out += addInlinePlaceholder(ctx, escapeHtml(next));
        i += 2;
        continue;
      }
      if (next === "," || next === ";") {
        out += addInlinePlaceholder(ctx, "&thinsp;");
        i += 2;
        continue;
      }
      if (next === " ") {
        out += " ";
        i += 2;
        continue;
      }

      // Named command
      const cmdMatch = /^\\([A-Za-z@]+\*?)/.exec(withMath.slice(i));
      if (cmdMatch) {
        const cmd = cmdMatch[1];
        let cursor = i + cmdMatch[0].length;

        // Logos & symbol macros
        if (cmd === "LaTeX") {
          if (withMath.startsWith("{}", cursor)) cursor += 2;
          out += addInlinePlaceholder(ctx, LATEX_LOGO_HTML);
          i = cursor;
          continue;
        }
        if (cmd === "TeX") {
          if (withMath.startsWith("{}", cursor)) cursor += 2;
          out += addInlinePlaceholder(ctx, TEX_LOGO_HTML);
          i = cursor;
          continue;
        }
        if (cmd === "dots" || cmd === "ldots") {
          if (withMath.startsWith("{}", cursor)) cursor += 2;
          out += addInlinePlaceholder(ctx, "&hellip;");
          i = cursor;
          continue;
        }
        if (cmd === "textbackslash") {
          if (withMath.startsWith("{}", cursor)) cursor += 2;
          out += addInlinePlaceholder(ctx, "&#92;");
          i = cursor;
          continue;
        }
        if (cmd === "newline") {
          out += addInlinePlaceholder(ctx, "<br />");
          i = cursor;
          continue;
        }
        if (cmd === "today") {
          if (withMath.startsWith("{}", cursor)) cursor += 2;
          out += addInlinePlaceholder(
            ctx,
            escapeHtml(
              new Date().toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              }),
            ),
          );
          i = cursor;
          continue;
        }

        // Formatting commands with 1 balanced argument
        const formatTagMap: Record<string, [string, string]> = {
          textbf: ["<strong>", "</strong>"],
          textit: ["<em>", "</em>"],
          emph: ["<em>", "</em>"],
          underline: ["<u>", "</u>"],
          texttt: ['<code class="latex-code">', "</code>"],
          textsc: ['<span class="latex-smallcaps">', "</span>"],
          textrm: ['<span class="latex-roman">', "</span>"],
          textsf: ['<span class="latex-sans">', "</span>"],
          sout: ["<s>", "</s>"],
        };

        if (cmd in formatTagMap) {
          const argStart = skipWhitespace(withMath, cursor);
          const group = readBalancedGroup(withMath, argStart, "{", "}");
          if (group) {
            const [openTag, closeTag] = formatTagMap[cmd];
            const inner =
              cmd === "texttt"
                ? escapeHtml(
                    group.content
                      .replace(/\\textbackslash(?:\{\}|\s+)?/g, "\\")
                      .replace(/\\([{}%_&#$])/g, "$1"),
                  )
                : processInline(group.content, ctx, absOffset + argStart + 1);
            out += addInlinePlaceholder(ctx, `${openTag}${inner}${closeTag}`);
            i = group.endIndex;
            continue;
          }
        }

        // \href{url}{label}
        if (cmd === "href") {
          const urlStart = skipWhitespace(withMath, cursor);
          const urlGrp = readBalancedGroup(withMath, urlStart, "{", "}");
          if (urlGrp) {
            const lblStart = skipWhitespace(withMath, urlGrp.endIndex);
            const lblGrp = readBalancedGroup(withMath, lblStart, "{", "}");
            if (lblGrp) {
              const safeHref = sanitizeUrl(urlGrp.content);
              const labelHtml = processInline(lblGrp.content, ctx, absOffset + lblStart + 1);
              if (safeHref) {
                out += addInlinePlaceholder(
                  ctx,
                  `<a href="${escapeAttr(safeHref)}" target="_blank" rel="noopener noreferrer" class="latex-link">${labelHtml}</a>`,
                );
              } else {
                out += labelHtml;
              }
              i = lblGrp.endIndex;
              continue;
            }
          }
        }

        // \url{url}
        if (cmd === "url") {
          const urlStart = skipWhitespace(withMath, cursor);
          const urlGrp = readBalancedGroup(withMath, urlStart, "{", "}");
          if (urlGrp) {
            const safeHref = sanitizeUrl(urlGrp.content);
            const display = escapeHtml(urlGrp.content.trim());
            if (safeHref) {
              out += addInlinePlaceholder(
                ctx,
                `<a href="${escapeAttr(safeHref)}" target="_blank" rel="noopener noreferrer" class="latex-link">${display}</a>`,
              );
            } else {
              out += display;
            }
            i = urlGrp.endIndex;
            continue;
          }
        }

        // \includegraphics[opts]{src}
        if (cmd === "includegraphics") {
          let argStart = skipWhitespace(withMath, cursor);
          if (withMath[argStart] === "[") {
            const optsGrp = readBalancedGroup(withMath, argStart, "[", "]");
            if (optsGrp) argStart = skipWhitespace(withMath, optsGrp.endIndex);
          }
          const srcGrp = readBalancedGroup(withMath, argStart, "{", "}");
          if (srcGrp) {
            const safeSrc = sanitizeUrl(srcGrp.content);
            if (safeSrc) {
              out += addInlinePlaceholder(
                ctx,
                `<img src="${escapeAttr(safeSrc)}" alt="LaTeX figure" class="latex-img" loading="lazy" />`,
              );
            }
            i = srcGrp.endIndex;
            continue;
          }
        }

        // \footnote{text}
        if (cmd === "footnote") {
          const fnStart = skipWhitespace(withMath, cursor);
          const fnGrp = readBalancedGroup(withMath, fnStart, "{", "}");
          if (fnGrp) {
            const num = ctx.footnotes.length + 1;
            const fnHtml = processInline(fnGrp.content, ctx, absOffset + fnStart + 1);
            ctx.footnotes.push({ num, html: fnHtml });
            out += addInlinePlaceholder(
              ctx,
              `<sup class="latex-fn-ref"><a id="fnref-${num}" href="#fn-${num}" class="latex-ref">[${num}]</a></sup>`,
            );
            i = fnGrp.endIndex;
            continue;
          }
        }

        // \ref{key}, \eqref{key}, \pageref{key} -> resolved in pass 2
        if (cmd === "ref" || cmd === "eqref" || cmd === "pageref") {
          const keyStart = skipWhitespace(withMath, cursor);
          const keyGrp = readBalancedGroup(withMath, keyStart, "{", "}");
          if (keyGrp) {
            const refKey = keyGrp.content.trim();
            out += `@@LATEX_REF:${cmd}:${refKey}@@`;
            i = keyGrp.endIndex;
            continue;
          }
        }

        // Silently consume standalone \label{...} inside inline text
        if (cmd === "label") {
          const lblStart = skipWhitespace(withMath, cursor);
          const lblGrp = readBalancedGroup(withMath, lblStart, "{", "}");
          if (lblGrp) {
            i = lblGrp.endIndex;
            continue;
          }
        }
      }
    }

    // Typography replacements
    if (ch === "~") {
      out += addInlinePlaceholder(ctx, "&nbsp;");
      i++;
      continue;
    }
    if (withMath.startsWith("---", i)) {
      out += addInlinePlaceholder(ctx, "&mdash;");
      i += 3;
      continue;
    }
    if (withMath.startsWith("--", i)) {
      out += addInlinePlaceholder(ctx, "&ndash;");
      i += 2;
      continue;
    }
    if (withMath.startsWith("``", i)) {
      out += addInlinePlaceholder(ctx, "&ldquo;");
      i += 2;
      continue;
    }
    if (withMath.startsWith("''", i)) {
      out += addInlinePlaceholder(ctx, "&rdquo;");
      i += 2;
      continue;
    }

    // Escape raw HTML-significant characters in literal text
    if (ch === "&") out += "&amp;";
    else if (ch === "<") out += "&lt;";
    else if (ch === ">") out += "&gt;";
    else out += ch;
    i++;
  }

  return out;
}

function lineAttrIf(
  ctx: CompilerContext,
  absPos: number,
  emit: boolean,
): string {
  if (!emit) return "";
  return ` data-source-line="${offsetToLine(ctx.lineOffsets, absPos)}"`;
}

/**
 * Wraps plain-text paragraph slices (between block elements) in `<p>` tags,
 * attaching exact `data-source-line` attributes when `emitLineAnchors` is true.
 */
function emitParagraphs(
  slice: string,
  sliceAbsStart: number,
  ctx: CompilerContext,
  emitLineAnchors: boolean,
  out: string[],
): void {
  const sepRe = /\n{2,}/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  const flushChunk = (rawChunk: string, rawStart: number) => {
    const leadingWs = rawChunk.length - rawChunk.trimStart().length;
    const trimmed = rawChunk.trim();
    if (!trimmed) return;
    if (/^@@LATEX_BLK_\d+@@$/.test(trimmed)) {
      out.push(trimmed);
      return;
    }
    const chunkAbsStart = sliceAbsStart + rawStart + leadingWs;
    const inlineHtml = processInline(trimmed, ctx, chunkAbsStart);
    const attr = lineAttrIf(ctx, chunkAbsStart, emitLineAnchors);
    out.push(`<p${attr}>${inlineHtml}</p>`);
  };

  while ((match = sepRe.exec(slice)) !== null) {
    flushChunk(slice.slice(cursor, match.index), cursor);
    cursor = match.index + match[0].length;
  }
  flushChunk(slice.slice(cursor), cursor);
}

/**
 * Compiles block-level LaTeX environments, display math, sections, and
 * paragraphs in a single pass over `rawBody` so every `data-source-line`
 * maps to its exact 1-based editor line with zero offset drift.
 */
function compileBlocks(
  rawBody: string,
  ctx: CompilerContext,
  absOffset: number,
  emitLineAnchors = true,
): string {
  const blocks: string[] = [];
  let textStart = 0;
  let i = 0;

  const flushTextUntil = (endIdx: number) => {
    if (endIdx > textStart) {
      emitParagraphs(
        rawBody.slice(textStart, endIdx),
        absOffset + textStart,
        ctx,
        emitLineAnchors,
        blocks,
      );
    }
  };

  const pushBlock = (html: string) => {
    blocks.push(addBlockPlaceholder(ctx, html).trim());
  };

  while (i < rawBody.length) {
    // 1. Environments: \begin{env} ... \end{env}
    if (rawBody.startsWith("\\begin{", i) && !isEscaped(rawBody, i)) {
      const nameGrp = readBalancedGroup(rawBody, i + 6, "{", "}");
      if (nameGrp) {
        const envName = nameGrp.content.trim();
        const matchEnd = findMatchingEnvEnd(rawBody, nameGrp.endIndex, envName);
        if (matchEnd) {
          flushTextUntil(i);
          const line = offsetToLine(ctx.lineOffsets, absOffset + i);
          const lineAttr = emitLineAnchors ? ` data-source-line="${line}"` : "";
          const innerRaw = rawBody.slice(nameGrp.endIndex, matchEnd.bodyEnd);

          if (VERBATIM_ENV_NAMES.has(envName)) {
            pushBlock(
              `<pre class="latex-verbatim"${lineAttr}><code>${escapeHtml(innerRaw.replace(/^\r?\n/, ""))}</code></pre>`,
            );
            i = matchEnd.endIndex;
            textStart = i;
            continue;
          }

          if (MATH_ENV_NAMES.has(envName)) {
            pushBlock(renderMathEnvironment(envName, innerRaw, line, ctx));
            i = matchEnd.endIndex;
            textStart = i;
            continue;
          }

          if (envName === "tabular") {
            let specCursor = skipWhitespace(rawBody, nameGrp.endIndex);
            let colSpec = "";
            let tableBodyStart = nameGrp.endIndex;
            if (rawBody[specCursor] === "[") {
              const posGrp = readBalancedGroup(rawBody, specCursor, "[", "]");
              if (posGrp) specCursor = skipWhitespace(rawBody, posGrp.endIndex);
            }
            if (rawBody[specCursor] === "{") {
              const specGrp = readBalancedGroup(rawBody, specCursor, "{", "}");
              if (specGrp) {
                colSpec = specGrp.content;
                tableBodyStart = specGrp.endIndex;
              }
            }
            const tableBody = rawBody.slice(tableBodyStart, matchEnd.bodyEnd);
            pushBlock(renderTabular(colSpec, tableBody, line, ctx));
            i = matchEnd.endIndex;
            textStart = i;
            continue;
          }

          if (envName === "itemize" || envName === "enumerate") {
            pushBlock(
              renderList(
                envName,
                innerRaw,
                line,
                ctx,
                absOffset + nameGrp.endIndex,
                emitLineAnchors,
              ),
            );
            i = matchEnd.endIndex;
            textStart = i;
            continue;
          }

          if (envName === "figure" || envName === "table") {
            pushBlock(renderFigureOrTableFloat(envName, innerRaw, line, ctx));
            i = matchEnd.endIndex;
            textStart = i;
            continue;
          }

          if (envName === "abstract") {
            const inner = compileBlocks(innerRaw, ctx, absOffset + nameGrp.endIndex, false);
            pushBlock(
              `<div class="latex-abstract"${lineAttr}><strong class="latex-abstract-title">Abstract</strong>${inner}</div>`,
            );
            i = matchEnd.endIndex;
            textStart = i;
            continue;
          }

          if (envName === "quote" || envName === "quotation") {
            const inner = compileBlocks(innerRaw, ctx, absOffset + nameGrp.endIndex, false);
            pushBlock(
              `<blockquote class="latex-quote"${lineAttr}>${inner}</blockquote>`,
            );
            i = matchEnd.endIndex;
            textStart = i;
            continue;
          }

          if (envName === "center" || envName === "flushleft" || envName === "flushright") {
            const align =
              envName === "center" ? "center" : envName === "flushright" ? "right" : "left";
            const inner = compileBlocks(innerRaw, ctx, absOffset + nameGrp.endIndex, false);
            pushBlock(
              `<div style="text-align:${align}"${lineAttr}>${inner}</div>`,
            );
            i = matchEnd.endIndex;
            textStart = i;
            continue;
          }

          if (envName in THEOREM_ENV_TITLES) {
            const { cleaned, keys } = extractLabels(innerRaw);
            const num = ++ctx.theoremCounter;
            const id = `thm-${num}`;
            const titleLabel = THEOREM_ENV_TITLES[envName];
            for (const key of keys) {
              ctx.labels.set(key, { id, label: String(num), kind: "theorem" });
            }
            const inner = compileBlocks(cleaned, ctx, absOffset + nameGrp.endIndex, false);
            pushBlock(
              `<div id="${id}" class="latex-theorem"${lineAttr} data-latex-env="${envName}"><span class="latex-theorem-title">${titleLabel} ${num}.</span> ${inner}</div>`,
            );
            i = matchEnd.endIndex;
            textStart = i;
            continue;
          }

          if (envName === "proof") {
            const inner = compileBlocks(innerRaw, ctx, absOffset + nameGrp.endIndex, false);
            pushBlock(
              `<div class="latex-proof"${lineAttr}><span class="latex-proof-title">Proof.</span> ${inner}</div>`,
            );
            i = matchEnd.endIndex;
            textStart = i;
            continue;
          }
        }
      }
    }

    // 2. Display math: \[ ... \]
    if (rawBody[i] === "\\" && rawBody[i + 1] === "[" && !isEscaped(rawBody, i)) {
      const closeIdx = rawBody.indexOf("\\]", i + 2);
      if (closeIdx !== -1) {
        flushTextUntil(i);
        const line = offsetToLine(ctx.lineOffsets, absOffset + i);
        const lineAttr = emitLineAnchors ? ` data-source-line="${line}"` : "";
        const math = rawBody.slice(i + 2, closeIdx);
        const rendered = renderMathWithCtx(ctx, math, true, line);
        pushBlock(`<div class="latex-math-block"${lineAttr}>${rendered}</div>`);
        i = closeIdx + 2;
        textStart = i;
        continue;
      }
    }

    // 3. Display math: $$ ... $$
    if (rawBody[i] === "$" && rawBody[i + 1] === "$" && !isEscaped(rawBody, i)) {
      const closeIdx = rawBody.indexOf("$$", i + 2);
      if (closeIdx !== -1) {
        flushTextUntil(i);
        const line = offsetToLine(ctx.lineOffsets, absOffset + i);
        const lineAttr = emitLineAnchors ? ` data-source-line="${line}"` : "";
        const math = rawBody.slice(i + 2, closeIdx);
        const rendered = renderMathWithCtx(ctx, math, true, line);
        pushBlock(`<div class="latex-math-block"${lineAttr}>${rendered}</div>`);
        i = closeIdx + 2;
        textStart = i;
        continue;
      }
    }

    // 4. \tableofcontents
    if (rawBody.startsWith("\\tableofcontents", i) && !isEscaped(rawBody, i)) {
      flushTextUntil(i);
      const line = offsetToLine(ctx.lineOffsets, absOffset + i);
      pushBlock(emitLineAnchors ? `@@LATEX_TOC:${line}@@` : "@@LATEX_TOC@@");
      i += 16;
      textStart = i;
      continue;
    }

    // 5. Section headings (\section, \subsection, \subsubsection, \paragraph)
    if (rawBody[i] === "\\" && !isEscaped(rawBody, i)) {
      const secMatch = /^\\(section|subsection|subsubsection|paragraph)(\*?)/.exec(
        rawBody.slice(i),
      );
      if (secMatch) {
        const cmd = secMatch[1];
        const isStarred = secMatch[2] === "*";
        const argStart = skipWhitespace(rawBody, i + secMatch[0].length);
        const group = readBalancedGroup(rawBody, argStart, "{", "}");
        if (group) {
          flushTextUntil(i);
          const line = offsetToLine(ctx.lineOffsets, absOffset + i);
          const lineAttr = emitLineAnchors ? ` data-source-line="${line}"` : "";
          const inlineTitle = processInline(group.content, ctx, absOffset + argStart + 1);
          const plainTitle = stripTags(inlineTitle) || group.content.trim();
          const id = ctx.slugify(plainTitle);

          let numStr: string | undefined;
          let level = 1;
          let tag = "h1";

          if (cmd === "section") {
            level = 1;
            tag = "h1";
            if (!isStarred && ctx.numberSections) {
              ctx.sectionCounters[0]++;
              ctx.sectionCounters[1] = 0;
              ctx.sectionCounters[2] = 0;
              numStr = `${ctx.sectionCounters[0]}`;
            }
          } else if (cmd === "subsection") {
            level = 2;
            tag = "h2";
            if (!isStarred && ctx.numberSections) {
              ctx.sectionCounters[1]++;
              ctx.sectionCounters[2] = 0;
              numStr = `${ctx.sectionCounters[0]}.${ctx.sectionCounters[1]}`;
            }
          } else if (cmd === "subsubsection") {
            level = 3;
            tag = "h3";
            if (!isStarred && ctx.numberSections) {
              ctx.sectionCounters[2]++;
              numStr = `${ctx.sectionCounters[0]}.${ctx.sectionCounters[1]}.${ctx.sectionCounters[2]}`;
            }
          } else {
            level = 4;
            tag = "h4";
          }

          let cursor = group.endIndex;
          const afterWs = skipWhitespace(rawBody, cursor);
          if (rawBody.startsWith("\\label", afterWs)) {
            const lblStart = skipWhitespace(rawBody, afterWs + 6);
            const lblGrp = readBalancedGroup(rawBody, lblStart, "{", "}");
            if (lblGrp) {
              const key = lblGrp.content.trim();
              if (key) {
                ctx.labels.set(key, {
                  id,
                  label: numStr || plainTitle,
                  kind: "section",
                });
              }
              cursor = lblGrp.endIndex;
            }
          }

          if (level <= 3) {
            ctx.headings.push({
              id,
              text: plainTitle,
              level,
              line,
              number: numStr,
            });
          }

          const numHtml = numStr
            ? `<span class="latex-sec-num">${numStr}</span> `
            : "";
          pushBlock(
            `<${tag} id="${escapeAttr(id)}" class="latex-h${level}"${lineAttr}>${numHtml}${inlineTitle}</${tag}>`,
          );
          i = cursor;
          textStart = i;
          continue;
        }
      }
    }

    i++;
  }

  flushTextUntil(rawBody.length);
  return blocks.join("\n");
}

function resolvePlaceholders(
  html: string,
  ctx: CompilerContext,
  includeFootnotes = true,
): string {
  let result = html;

  // Render inline \tableofcontents if requested
  const tocEntries: Array<{ key: string; line?: string }> = [];
  for (const [k, v] of ctx.blockPlaceholders.entries()) {
    const tocMatch = /^@@LATEX_TOC(?::(\d+))?@@$/.exec(v);
    if (tocMatch) tocEntries.push({ key: k, line: tocMatch[1] });
  }
  if (tocEntries.length > 0) {
    const tocItems = ctx.headings
      .map((h) => {
        const prefix = h.number ? `<span class="latex-toc-num">${h.number}</span> ` : "";
        return `<li class="latex-toc-l${h.level}"><a href="#${escapeAttr(h.id)}" class="latex-ref">${prefix}${escapeHtml(h.text)}</a></li>`;
      })
      .join("");
    for (const entry of tocEntries) {
      const lineAttr = entry.line ? ` data-source-line="${entry.line}"` : "";
      const tocHtml = tocItems
        ? `<nav class="latex-toc" aria-label="Contents"${lineAttr}><div class="latex-toc-title">Contents</div><ul>${tocItems}</ul></nav>`
        : "";
      ctx.blockPlaceholders.set(entry.key, tocHtml);
    }
  }

  // Append footnotes section BEFORE restoring placeholders so nested inline
  // tokens (smart quotes, math, formatting) inside footnotes resolve cleanly.
  if (includeFootnotes && ctx.footnotes.length > 0) {
    const fnItems = ctx.footnotes
      .map(
        (fn) =>
          `<li id="fn-${fn.num}"><span class="latex-fn-body">${fn.html}</span> <a href="#fnref-${fn.num}" class="latex-ref" aria-label="Back to reference ${fn.num}">&crarr;</a></li>`,
      )
      .join("");
    result += `\n<section class="latex-footnotes" aria-label="Footnotes"><ol>${fnItems}</ol></section>`;
  }

  // Iteratively restore block & inline placeholders (nested inside each other)
  for (let pass = 0; pass < 8; pass++) {
    let changed = false;
    result = result.replace(/@@LATEX_(?:BLK|INL)_\d+@@/g, (token) => {
      const replacement =
        ctx.blockPlaceholders.get(token) ?? ctx.inlinePlaceholders.get(token);
      if (replacement !== undefined) {
        changed = true;
        return replacement;
      }
      return token;
    });
    if (!changed) break;
  }

  // Resolve \ref / \eqref / \pageref tokens
  result = result.replace(/@@LATEX_REF:(ref|eqref|pageref):([^@]+)@@/g, (_, cmd: string, rawKey: string) => {
    const key = rawKey.trim();
    const target = ctx.labels.get(key);
    if (!target) {
      return `<span class="latex-ref-missing" title="Undefined reference: ${escapeAttr(key)}">[?]</span>`;
    }
    const text =
      cmd === "eqref" && !target.label.startsWith("(")
        ? `(${target.label})`
        : target.label;
    return `<a href="#${escapeAttr(target.id)}" class="latex-ref" data-ref-key="${escapeAttr(key)}">${escapeHtml(text)}</a>`;
  });

  return result;
}

function sanitizeLatexHtml(rawHtml: string): string {
  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true, svg: true, svgFilters: true },
    ADD_TAGS: MATHML_TAGS,
    ADD_ATTR: EXTRA_ALLOWED_ATTRS,
  });
}

/**
 * Synchronous LaTeX to HTML document compiler.
 * Pass `options.katex` to render KaTeX equations synchronously, or call
 * `compileLatexDocument()` to lazy-load KaTeX automatically.
 */
export function compileLatexToHtml(
  latexContent: string,
  localeOrOptions?: string | LatexCompileOptions,
): LatexRenderResult {
  const options: LatexCompileOptions =
    typeof localeOrOptions === "string"
      ? { locale: localeOrOptions }
      : (localeOrOptions ?? {});

  const normalized = (latexContent || "").normalize("NFC");
  const stripped = stripLatexComments(normalized);
  const lineOffsets = computeLineOffsets(stripped);
  const macros = extractMacroDefinitions(stripped);

  // Locate \begin{document} ... \end{document} while preserving offset for line numbers
  let preamble = "";
  let body = stripped;
  let bodyOffset = 0;

  const beginDocIdx = stripped.indexOf("\\begin{document}");
  if (beginDocIdx !== -1) {
    preamble = stripped.slice(0, beginDocIdx);
    const bodyStart = beginDocIdx + "\\begin{document}".length;
    const endDocIdx = stripped.indexOf("\\end{document}", bodyStart);
    body = endDocIdx !== -1 ? stripped.slice(bodyStart, endDocIdx) : stripped.slice(bodyStart);
    bodyOffset = bodyStart;
  }

  const ctx: CompilerContext = {
    katex: options.katex ?? null,
    macros,
    numberSections: options.numberSections ?? true,
    numberEquations: options.numberEquations ?? true,
    lineOffsets,
    baseOffset: bodyOffset,
    blockPlaceholders: new Map(),
    inlinePlaceholders: new Map(),
    blockCounter: 0,
    inlineCounter: 0,
    labels: new Map(),
    headings: [],
    footnotes: [],
    diagnostics: [],
    slugify: createHeadingSlugifier(),
    sectionCounters: [0, 0, 0],
    equationCounter: 0,
    figureCounter: 0,
    tableCounter: 0,
    theoremCounter: 0,
  };

  // Extract metadata from preamble (falling back to stripped source if no preamble)
  const metaSource = preamble || stripped;
  const rawTitle = extractPreambleArg(metaSource, "title") ?? "";
  const rawAuthor = extractPreambleArg(metaSource, "author") ?? "";
  const rawDate = extractPreambleArg(metaSource, "date") ?? "";

  const titleHtml = rawTitle
    ? sanitizeLatexHtml(resolvePlaceholders(processInline(rawTitle, ctx, 0), ctx, false))
    : "";
  const authorHtml = rawAuthor
    ? sanitizeLatexHtml(resolvePlaceholders(processInline(rawAuthor, ctx, 0), ctx, false))
    : "";

  let date = "";
  if (rawDate) {
    if (rawDate === "\\today" || rawDate === "\\today{}") {
      date = new Date().toLocaleDateString(options.locale, {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } else {
      date = stripTags(
        sanitizeLatexHtml(resolvePlaceholders(processInline(rawDate, ctx, 0), ctx, false)),
      );
    }
  }

  // Preserve exact character offsets when stripping \maketitle
  const bodyWithoutMakeTitle = body.replace(/\\maketitle\b/g, (m) => " ".repeat(m.length));
  const compiledBody = compileBlocks(bodyWithoutMakeTitle, ctx, bodyOffset);
  const resolved = resolvePlaceholders(compiledBody, ctx);
  const sanitized = sanitizeLatexHtml(resolved);

  const errors = ctx.diagnostics.map((d) => d.message);

  return {
    html: sanitized,
    title: stripTags(titleHtml),
    titleHtml,
    author: stripTags(authorHtml),
    authorHtml,
    date,
    headings: ctx.headings,
    hasErrors: ctx.diagnostics.length > 0,
    errors,
    diagnostics: ctx.diagnostics,
  };
}

/**
 * Asynchronous LaTeX compiler that lazy-loads KaTeX via `katexLoader`
 * before compiling the document.
 */
export async function compileLatexDocument(
  latexContent: string,
  options: Omit<LatexCompileOptions, "katex"> = {},
): Promise<LatexRenderResult> {
  const katex = await loadKatex();
  return compileLatexToHtml(latexContent, { ...options, katex });
}
