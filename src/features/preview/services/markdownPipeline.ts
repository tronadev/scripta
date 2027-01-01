import {
  Marked,
  type Token,
  type Tokens,
  type TokensList,
  type TokenizerAndRendererExtension,
} from "marked";
import DOMPurify from "dompurify";
import { loadKatex, renderKatexExpression } from "./katexLoader";
import {
  isExplicitFileTreeLanguage,
  parseFileTree,
  shouldRenderAsFileTree,
  type FileTreeParseResult,
} from "./fileTreeParser";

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

export type MarkdownBlock =
  | {
      kind: "html";
      id: string;
      fingerprint: string;
      sourceLine: number;
      html: string;
    }
  | {
      kind: "code";
      id: string;
      fingerprint: string;
      sourceLine: number;
      lang: string;
      code: string;
    }
  | {
      kind: "file-tree";
      id: string;
      fingerprint: string;
      sourceLine: number;
      lang: string;
      rawText: string;
      parsed: FileTreeParseResult;
    }
  | {
      kind: "mermaid";
      id: string;
      fingerprint: string;
      sourceLine: number;
      code: string;
      blockIndex: number;
    }
  | {
      kind: "svg";
      id: string;
      fingerprint: string;
      sourceLine: number;
      svg: string;
      origin: "fenced" | "inline";
      blockIndex: number;
    };

export interface MarkdownBlocksResult {
  blocks: MarkdownBlock[];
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

const ALERT_ICONS: Record<AlertType, string> = {
  note: `<svg class="md-alert-icon" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-6.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM6.5 7.75A.75.75 0 0 1 7.25 7h1a.75.75 0 0 1 .75.75v2.75h.25a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5h.25v-2h-.25a.75.75 0 0 1-.75-.75ZM8 6a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"></path></svg>`,
  tip: `<svg class="md-alert-icon" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M8 1.5c-2.363 0-4 1.69-4 3.75 0 .984.424 1.625.984 2.304l.214.253c.223.264.47.556.673.848.284.411.537.896.621 1.49a.75.75 0 0 1-1.484.211c-.04-.282-.163-.547-.37-.847a8.456 8.456 0 0 0-.542-.68c-.084-.1-.173-.205-.268-.32C3.201 7.75 2.5 6.766 2.5 5.25 2.5 2.31 4.863 0 8 0s5.5 2.31 5.5 5.25c0 1.516-.701 2.5-1.328 3.259-.095.115-.184.22-.268.319-.207.245-.383.453-.541.681-.208.3-.33.565-.37.847a.751.751 0 0 1-1.485-.212c.084-.593.337-1.078.621-1.489.203-.292.45-.584.673-.848.075-.088.147-.173.213-.253.561-.679.985-1.32.985-2.304 0-2.06-1.637-3.75-4-3.75ZM5.75 12h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5ZM6 15.25a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5a.75.75 0 0 1-.75-.75Z"></path></svg>`,
  important: `<svg class="md-alert-icon" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v9.5A1.75 1.75 0 0 1 14.25 13H8.06l-2.573 2.573A1.458 1.458 0 0 1 3 14.543V13H1.75A1.75 1.75 0 0 1 0 11.25Zm1.75-.25a.25.25 0 0 0-.25.25v9.5c0 .138.112.25.25.25h2a.75.75 0 0 1 .75.75v2.19l2.72-2.72a.749.749 0 0 1 .53-.22h6.5a.25.25 0 0 0 .25-.25v-9.5a.25.25 0 0 0-.25-.25Zm7 2.25v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"></path></svg>`,
  warning: `<svg class="md-alert-icon" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575Zm1.763.707a.25.25 0 0 0-.44 0L1.698 13.132a.25.25 0 0 0 .22.368h12.164a.25.25 0 0 0 .22-.368Zm.53 3.996v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"></path></svg>`,
  caution: `<svg class="md-alert-icon" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M4.47.22A.749.749 0 0 1 5 0h6c.199 0 .389.079.53.22l4.25 4.25c.141.14.22.331.22.53v6a.749.749 0 0 1-.22.53l-4.25 4.25A.749.749 0 0 1 11 16H5a.749.749 0 0 1-.53-.22L.22 11.53A.749.749 0 0 1 0 11V5c0-.199.079-.389.22-.53Zm.84 1.28L1.5 5.31v5.38l3.81 3.81h5.38l3.81-3.81V5.31L10.69 1.5ZM8 4a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 4Zm0 8a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"></path></svg>`,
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

const VOID_HTML_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const STANDALONE_SVG_RE = /^<svg[\s>][\s\S]*<\/svg>$/i;

/** Computes a fast deterministic 32-bit FNV-1a fingerprint with length suffix. */
function computeFingerprint(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${(hash >>> 0).toString(36)}:${value.length}`;
}

/**
 * Estimates open/close tag depth delta for a raw HTML token so multi-token
 * HTML containers (like `<details>...</details>`) stay grouped in one slice.
 */
function computeHtmlTagDepthDelta(rawHtml: string): number {
  const withoutComments = rawHtml.replace(/<!--[\s\S]*?-->/g, "");
  const tagRe = /<(\/?)([a-zA-Z][\w:-]*)(?:\s[^>]*)?(\/?)>/g;
  let delta = 0;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(withoutComments)) !== null) {
    const isClosing = match[1] === "/";
    const tagName = match[2].toLowerCase();
    const isSelfClosing = match[3] === "/";
    if (VOID_HTML_TAGS.has(tagName) || isSelfClosing) continue;
    delta += isClosing ? -1 : 1;
  }
  return delta;
}

function sanitizeMarkdownHtml(rawHtml: string): string {
  ensurePurifyCheckboxHook();
  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true, svg: true, svgFilters: true },
    ADD_TAGS: MATHML_TAGS,
    ADD_ATTR: EXTRA_ALLOWED_ATTRS,
  });
}

function sanitizeSvgMarkup(rawSvg: string): string | null {
  if (!rawSvg.trim()) return null;
  const cleanSvg = DOMPurify.sanitize(rawSvg, {
    USE_PROFILES: { svg: true, svgFilters: true },
  });
  return cleanSvg.includes("<svg") ? cleanSvg : null;
}

interface ConfiguredMarkdownParser {
  instance: Marked;
  headings: MarkdownHeadingItem[];
  hasMath: boolean;
}

async function createConfiguredMarkdownParser(
  source: string,
  options: MarkdownPipelineOptions,
): Promise<ConfiguredMarkdownParser> {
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
            return `<div class="md-alert md-alert-${kind}" data-alert-type="${kind}"${sourceLineAttr(token)}><div class="md-alert-title">${ALERT_ICONS[kind]}<span>${ALERT_LABELS[kind]}</span></div>${bodyHtml}</div>\n`;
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

  return { instance, headings, hasMath: Boolean(katex) };
}

/**
 * Pure Markdown compilation pipeline returning a single sanitized HTML string.
 */
export async function renderMarkdownPipeline(
  rawContent: string,
  options: MarkdownPipelineOptions = {},
): Promise<MarkdownPipelineResult> {
  const source = rawContent || "";
  if (!source.trim()) {
    return { html: "", headings: [], hasMath: false };
  }

  const { instance, headings, hasMath } = await createConfiguredMarkdownParser(
    source,
    options,
  );
  const tokens = instance.lexer(source);
  const lineOffsets = computeLineOffsets(source);
  attachSourceLines(tokens, source, lineOffsets, 0);

  const rawHtml = instance.parser(tokens);
  const sanitized = sanitizeMarkdownHtml(rawHtml);

  return { html: sanitized, headings, hasMath };
}

/**
 * Pure block-level Markdown compilation pipeline for fine-grained React rendering.
 * Splits top-level tokens into typed `MarkdownBlock` items while preserving
 * `tokens.links` for reference-style links and grouping multi-token raw HTML blocks.
 */
export async function renderMarkdownBlocks(
  rawContent: string,
  options: MarkdownPipelineOptions = {},
): Promise<MarkdownBlocksResult> {
  const source = rawContent || "";
  if (!source.trim()) {
    return { blocks: [], headings: [], hasMath: false };
  }

  const { instance, headings, hasMath } = await createConfiguredMarkdownParser(
    source,
    options,
  );
  const tokens: TokensList = instance.lexer(source);
  const lineOffsets = computeLineOffsets(source);
  attachSourceLines(tokens, source, lineOffsets, 0);

  const blocks: MarkdownBlock[] = [];
  let htmlBuffer: Token[] = [];
  let htmlDepth = 0;
  let mermaidCount = 0;
  let svgCount = 0;

  const flushHtmlBuffer = () => {
    if (htmlBuffer.length === 0) return;
    const hasMeaningful = htmlBuffer.some(
      (t) => t.type !== "space" && t.type !== "def",
    );
    if (!hasMeaningful) {
      htmlBuffer = [];
      return;
    }
    const slice = Object.assign([...htmlBuffer], {
      links: tokens.links,
    }) as TokensList;
    const firstLine =
      (htmlBuffer.find((t) => t.type !== "space" && t.type !== "def") as
        | SourcedToken
        | undefined)?.sourceLine ?? 1;
    const rawHtml = instance.parser(slice);
    const sanitized = sanitizeMarkdownHtml(rawHtml);
    if (sanitized.trim()) {
      blocks.push({
        kind: "html",
        id: "",
        fingerprint: computeFingerprint(sanitized),
        sourceLine: firstLine,
        html: sanitized,
      });
    }
    htmlBuffer = [];
  };

  for (const token of tokens) {
    if (token.type === "space" || token.type === "def") {
      if (htmlDepth > 0) {
        htmlBuffer.push(token);
      }
      continue;
    }

    if (htmlDepth > 0) {
      htmlBuffer.push(token);
      if (token.type === "html") {
        htmlDepth = Math.max(0, htmlDepth + computeHtmlTagDepthDelta(token.raw));
      }
      if (htmlDepth === 0) {
        flushHtmlBuffer();
      }
      continue;
    }

    const line = (token as SourcedToken).sourceLine ?? 1;

    if (token.type === "html" || token.type === "paragraph") {
      const trimmed = token.raw.trim();
      if (STANDALONE_SVG_RE.test(trimmed)) {
        const cleanSvg = sanitizeSvgMarkup(trimmed);
        if (cleanSvg) {
          flushHtmlBuffer();
          svgCount += 1;
          blocks.push({
            kind: "svg",
            id: "",
            fingerprint: computeFingerprint(cleanSvg),
            sourceLine: line,
            svg: cleanSvg,
            origin: "inline",
            blockIndex: svgCount,
          });
          continue;
        }
      }
    }

    if (token.type === "html") {
      const delta = computeHtmlTagDepthDelta(token.raw);
      htmlBuffer.push(token);
      if (delta > 0) {
        htmlDepth = delta;
      } else {
        flushHtmlBuffer();
      }
      continue;
    }

    if (token.type === "code") {
      flushHtmlBuffer();
      const codeToken = token as Tokens.Code;
      const lang = (codeToken.lang || "").trim().split(/\s+/)[0]?.toLowerCase() || "";
      const codeText = codeToken.text ?? "";

      if (lang === "mermaid") {
        mermaidCount += 1;
        blocks.push({
          kind: "mermaid",
          id: "",
          fingerprint: computeFingerprint(`mermaid:${codeText}`),
          sourceLine: line,
          code: codeText,
          blockIndex: mermaidCount,
        });
        continue;
      }

      if (lang === "svg") {
        const cleanSvg = sanitizeSvgMarkup(codeText);
        if (cleanSvg) {
          svgCount += 1;
          blocks.push({
            kind: "svg",
            id: "",
            fingerprint: computeFingerprint(`svg:${cleanSvg}`),
            sourceLine: line,
            svg: cleanSvg,
            origin: "fenced",
            blockIndex: svgCount,
          });
          continue;
        }
      }

      if (shouldRenderAsFileTree(lang, codeText)) {
        const parsed = parseFileTree(codeText, {
          allowIndentOnly: isExplicitFileTreeLanguage(lang),
        });
        if (parsed) {
          blocks.push({
            kind: "file-tree",
            id: "",
            fingerprint: computeFingerprint(`tree:${lang}:${codeText}`),
            sourceLine: line,
            lang,
            rawText: codeText,
            parsed,
          });
          continue;
        }
      }

      blocks.push({
        kind: "code",
        id: "",
        fingerprint: computeFingerprint(`code:${lang}:${codeText}`),
        sourceLine: line,
        lang,
        code: codeText,
      });
      continue;
    }

    htmlBuffer.push(token);
  }

  flushHtmlBuffer();

  return { blocks, headings, hasMath };
}
