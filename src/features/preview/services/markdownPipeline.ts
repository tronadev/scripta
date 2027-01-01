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
