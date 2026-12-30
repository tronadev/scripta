import {
  Marked,
  type Token,
  type Tokens,
  type TokenizerAndRendererExtension,
} from "marked";
import DOMPurify from "dompurify";
import { loadKatex, renderKatexExpression } from "./katexLoader";

export interface MarkdownHeadingItem {
  id: string;
  text: string;
  level: number;
  line: number;
}

export interface MarkdownPipelineOptions {
  /** Render `$...$` and `$$...$$` via lazy-loaded KaTeX (default true). */
  mathEnabled?: boolean;
  /** Treat single newlines as `<br>` (GFM soft breaks, default false). */
  breaks?: boolean;
  /** Render task checkboxes as enabled when true (default true). */
  interactiveCheckboxes?: boolean;
}

export interface MarkdownPipelineResult {
  html: string;
  headings: MarkdownHeadingItem[];
  hasMath: boolean;
}

type SourcedToken = Token & { sourceLine?: number };

type AlertType = "note" | "tip" | "important" | "warning" | "caution";

const ALERT_LABELS: Record<AlertType, string> = {
  note: "Note",
  tip: "Tip",
  important: "Important",
  warning: "Warning",
  caution: "Caution",
};

const ALERT_RE = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\r?\n|$)/i;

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
  "input",
];

const EXTRA_ALLOWED_ATTRS = [
  "xmlns",
  "display",
  "mathvariant",
  "columnalign",
  "rowalign",
  "data-source-line",
  "data-alert-type",
  "target",
  "rel",
  "type",
  "checked",
  "disabled",
  "aria-hidden",
  "aria-label",
  "role",
];

let purifyHookInstalled = false;

function ensurePurifyCheckboxHook(): void {
  if (purifyHookInstalled || typeof DOMPurify.addHook !== "function") return;
  purifyHookInstalled = true;
  DOMPurify.addHook("uponSanitizeElement", (node, data) => {
    if (data.tagName === "input") {
      const el = node as Element;
      if (el.getAttribute("type")?.toLowerCase() !== "checkbox") {
        el.remove();
      }
    }
  });
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Computes starting character offsets for each 1-based line in `src`.
 */
function computeLineOffsets(src: string): number[] {
  const offsets: number[] = [0];
  for (let i = 0; i < src.length; i++) {
    if (src.charCodeAt(i) === 10) {
      offsets.push(i + 1);
    }
  }
  return offsets;
}

/**
 * Binary-searches `lineOffsets` to return the 1-based line number for `charOffset`.
 */
function offsetToLine(lineOffsets: number[], charOffset: number): number {
  let lo = 0;
  let hi = lineOffsets.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lineOffsets[mid] <= charOffset) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return Math.max(1, hi + 1);
}

/**
 * Walks Marked tokens and attaches approximate-exact 1-based `sourceLine` metadata
 * by matching each token's `raw` slice sequentially against `src`.
 */
function attachSourceLines(
  tokens: Token[],
  src: string,
  lineOffsets: number[],
  startOffset = 0,
): number {
  let cursor = startOffset;
  for (const token of tokens) {
    const raw = token.raw ?? "";
    if (!raw) continue;
    const found = src.indexOf(raw, cursor);
    const tokenStart = found !== -1 ? found : cursor;
    const leadingNewlines = raw.match(/^\s*\n/) ? raw.search(/\S/) : 0;
    const effectiveOffset =
      leadingNewlines > 0 ? tokenStart + leadingNewlines : tokenStart;

    (token as SourcedToken).sourceLine = offsetToLine(
      lineOffsets,
      Math.min(effectiveOffset, src.length),
    );

    if (token.type === "list") {
      const listToken = token as Tokens.List;
      let itemCursor = tokenStart;
      for (const item of listToken.items) {
        const itemRaw = item.raw ?? "";
        const itemFound = itemRaw ? src.indexOf(itemRaw, itemCursor) : -1;
        const itemStart = itemFound !== -1 ? itemFound : itemCursor;
        (item as SourcedToken).sourceLine = offsetToLine(
          lineOffsets,
          itemStart,
        );
        if (Array.isArray(item.tokens) && item.tokens.length > 0) {
          attachSourceLines(item.tokens, src, lineOffsets, itemStart);
        }
        itemCursor = itemStart + itemRaw.length;
      }
    } else if (token.type === "blockquote") {
      const bq = token as Tokens.Blockquote;
      if (Array.isArray(bq.tokens) && bq.tokens.length > 0) {
        // Assign sequential lines inside blockquote without leaving raw `>` mismatch
        let innerLine = (token as SourcedToken).sourceLine ?? 1;
        for (const child of bq.tokens) {
          (child as SourcedToken).sourceLine = innerLine;
          const newlines = (child.raw?.match(/\n/g) ?? []).length;
          innerLine += Math.max(1, newlines);
        }
      }
    }

    if (found !== -1) {
      cursor = found + raw.length;
    }
  }
  return cursor;
}

/**
 * Generates URL-safe, duplicate-free heading anchor slugs.
 */
function createSlugifier(): (rawText: string) => string {
  const counts = new Map<string, number>();
  return (rawText: string): string => {
    const base = rawText
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/<[^>]+>/g, "")
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-") || "section";

    const prev = counts.get(base) ?? 0;
    counts.set(base, prev + 1);
    return prev === 0 ? base : `${base}-${prev + 1}`;
  };
}

/**
 * Detects whether a Markdown document likely contains LaTeX math expressions
 * outside fenced code blocks and inline code spans.
 */
export function hasMarkdownMathSyntax(content: string): boolean {
  if (!content.includes("$")) return false;
  const withoutCode = content
    .replace(/```[\s\S]*?```/g, "")
    .replace(/~~~[\s\S]*?~~~/g, "")
    .replace(/`[^`\n]+`/g, "");

  if (/\$\$[\s\S]+?\$\$/.test(withoutCode)) return true;
  return /(?:^|[^\\$])\$(?!\s)(?:\\.|[^$\\\n])+?(?<!\s)\$(?!\d)/m.test(
    withoutCode,
  );
}

function sourceLineAttr(token: Token): string {
  const line = (token as SourcedToken).sourceLine;
  return line ? ` data-source-line="${line}"` : "";
}

function isExternalHref(href: string): boolean {
  return /^(?:https?:\/\/|mailto:)/i.test(href);
}

function createMathExtensions(
  katex: typeof import("katex").default,
): TokenizerAndRendererExtension[] {
  const mathBlock: TokenizerAndRendererExtension = {
    name: "mathBlock",
    level: "block",
    start(src: string) {
      return src.indexOf("$$");
    },
    tokenizer(src: string) {
      const match = /^\$\$([\s\S]+?)\$\$(?:[ \t]*\r?\n|$)/.exec(src);
      if (!match) return undefined;
      return {
        type: "mathBlock",
        raw: match[0],
        text: match[1].trim(),
      };
    },
    renderer(token) {
      const lineAttr = sourceLineAttr(token as Token);
      const rendered = renderKatexExpression(katex, token.text as string, true);
      return `<div class="md-math-block"${lineAttr}>${rendered}</div>\n`;
    },
  };

  const mathInline: TokenizerAndRendererExtension = {
    name: "mathInline",
    level: "inline",
    start(src: string) {
      const idx = src.indexOf("$");
      return idx === -1 ? undefined : idx;
    },
    tokenizer(src: string) {
      if (src.startsWith("$$")) return undefined;
      const match = /^\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$(?!\d)/.exec(src);
      if (!match) return undefined;
      return {
        type: "mathInline",
        raw: match[0],
        text: match[1],
      };
    },
    renderer(token) {
      const rendered = renderKatexExpression(katex, token.text as string, false);
      return `<span class="md-math-inline">${rendered}</span>`;
    },
  };

  return [mathBlock, mathInline];
}

/**
 * Pure Markdown compilation pipeline:
 * - Uses an isolated `Marked` instance (never mutates global `marked`).
 * - Attaches 1-based `data-source-line` anchors for 2-way scroll sync & click-to-jump.
 * - Extracts deduplicated heading outline (TOC).
 * - Renders GFM Alert Callouts (`> [!NOTE|TIP|IMPORTANT|WARNING|CAUTION]`).
 * - Lazy-loads KaTeX only when math syntax exists and `mathEnabled` is true.
 * - Sanitizes final HTML via DOMPurify with strict tag/attribute allowlists.
 */
export async function renderMarkdownPipeline(
  rawContent: string,
  options: MarkdownPipelineOptions = {},
): Promise<MarkdownPipelineResult> {
  const source = rawContent || "";
  if (!source.trim()) {
    return { html: "", headings: [], hasMath: false };
  }

  const mathEnabled = options.mathEnabled ?? true;
  const breaks = options.breaks ?? false;
  const interactiveCheckboxes = options.interactiveCheckboxes ?? true;

  const shouldLoadMath = mathEnabled && hasMarkdownMathSyntax(source);
  const katex = shouldLoadMath ? await loadKatex() : null;

  const headings: MarkdownHeadingItem[] = [];
  const slugify = createSlugifier();

  const instance = new Marked({
    gfm: true,
    breaks,
  });

  if (katex) {
    instance.use({ extensions: createMathExtensions(katex) });
  }

  instance.use({
    renderer: {
      heading(token: Tokens.Heading) {
        const innerHtml = this.parser.parseInline(token.tokens);
        const plainText = innerHtml.replace(/<[^>]+>/g, "").trim() || token.text;
        const id = slugify(plainText);
        const line = (token as SourcedToken).sourceLine ?? 1;
        headings.push({
          id,
          text: plainText,
          level: token.depth,
          line,
        });
        return `<h${token.depth} id="${escapeAttr(id)}" data-source-line="${line}">${innerHtml}</h${token.depth}>\n`;
      },

      paragraph(token: Tokens.Paragraph) {
        const innerHtml = this.parser.parseInline(token.tokens);
        return `<p${sourceLineAttr(token)}>${innerHtml}</p>\n`;
      },

      blockquote(token: Tokens.Blockquote) {
        const firstToken = token.tokens[0];
        if (firstToken && firstToken.type === "paragraph") {
          const firstText = firstToken.text ?? "";
          const alertMatch = ALERT_RE.exec(firstText);
          if (alertMatch) {
            const kind = alertMatch[1].toLowerCase() as AlertType;
            const remainingFirst = firstText.slice(alertMatch[0].length);
            const clonedTokens: Token[] = [...token.tokens];

            if (remainingFirst.trim()) {
              const inlineTokens = instance.Lexer.lexInline(remainingFirst);
              clonedTokens[0] = {
                ...firstToken,
                text: remainingFirst,
                raw: remainingFirst,
                tokens: inlineTokens,
              } as Tokens.Paragraph;
            } else {
              clonedTokens.shift();
            }

            const bodyHtml = this.parser.parse(clonedTokens);
            return `<div class="md-alert md-alert-${kind}" data-alert-type="${kind}"${sourceLineAttr(token)}><div class="md-alert-title">${ALERT_LABELS[kind]}</div>${bodyHtml}</div>\n`;
          }
        }
        const bodyHtml = this.parser.parse(token.tokens);
        return `<blockquote${sourceLineAttr(token)}>\n${bodyHtml}</blockquote>\n`;
      },

      code(token: Tokens.Code) {
        const lang = (token.lang || "").trim().split(/\s+/)[0] || "";
        const classAttr = lang
          ? ` class="language-${escapeAttr(lang)}"`
          : "";
        return `<pre${sourceLineAttr(token)}><code${classAttr}>${escapeHtml(token.text)}\n</code></pre>\n`;
      },

      table(token: Tokens.Table) {
        let headerCells = "";
        for (let i = 0; i < token.header.length; i++) {
          const cell = token.header[i];
          const align = token.align[i];
          const alignAttr = align ? ` style="text-align:${align}"` : "";
          headerCells += `<th${alignAttr}>${this.parser.parseInline(cell.tokens)}</th>`;
        }

        let bodyRows = "";
        for (const row of token.rows) {
          let rowCells = "";
          for (let i = 0; i < row.length; i++) {
            const cell = row[i];
            const align = token.align[i];
            const alignAttr = align ? ` style="text-align:${align}"` : "";
            rowCells += `<td${alignAttr}>${this.parser.parseInline(cell.tokens)}</td>`;
          }
          bodyRows += `<tr>${rowCells}</tr>\n`;
        }

        return `<table${sourceLineAttr(token)}>\n<thead>\n<tr>${headerCells}</tr>\n</thead>\n${bodyRows ? `<tbody>\n${bodyRows}</tbody>\n` : ""}</table>\n`;
      },

      hr(token: Tokens.Hr) {
        return `<hr${sourceLineAttr(token)} />\n`;
      },

      checkbox(token: Tokens.Checkbox) {
        const checkedAttr = token.checked ? " checked" : "";
        const disabledAttr = interactiveCheckboxes ? "" : " disabled";
        return `<input type="checkbox"${checkedAttr}${disabledAttr} />`;
      },

      listitem(item: Tokens.ListItem) {
        const lineAttr = sourceLineAttr(item);
        const itemBody = this.parser.parse(item.tokens);
        return `<li${lineAttr}>${itemBody}</li>\n`;
      },

      link(token: Tokens.Link) {
        const href = token.href || "";
        const text = this.parser.parseInline(token.tokens);
        const titleAttr = token.title
          ? ` title="${escapeAttr(token.title)}"`
          : "";

        if (isExternalHref(href)) {
          return `<a href="${escapeAttr(href)}"${titleAttr} target="_blank" rel="noopener noreferrer">${text}</a>`;
        }
        return `<a href="${escapeAttr(href)}"${titleAttr}>${text}</a>`;
      },
    },
  });

  const tokens = instance.lexer(source);
  const lineOffsets = computeLineOffsets(source);
  attachSourceLines(tokens, source, lineOffsets, 0);

  const rawHtml = instance.parser(tokens);
  ensurePurifyCheckboxHook();

  const sanitized = DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true, svg: true, svgFilters: true },
    ADD_TAGS: MATHML_TAGS,
    ADD_ATTR: EXTRA_ALLOWED_ATTRS,
  });

  return {
    html: sanitized,
    headings,
    hasMath: Boolean(katex),
  };
}
