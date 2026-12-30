import DOMPurify from "dompurify";

export interface SvgDimensions {
  width: number | null;
  height: number | null;
  viewBox: string | null;
}

export interface SvgMetadata {
  width: number | null;
  height: number | null;
  viewBox: string | null;
  elementCount: number;
  byteSize: number;
}

export interface SvgErrorInfo {
  message: string;
  line: number | null;
}

export type SvgProcessResult =
  | {
      ok: true;
      cleanSvg: string;
      metadata: SvgMetadata;
    }
  | {
      ok: false;
      error: SvgErrorInfo;
    };

export const SVG_STARTERS: ReadonlyArray<{ label: string; code: string }> = [
  {
    label: "Icon 24×24",
    code: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="12" cy="12" r="9" />
  <path d="M8.5 12.5l2.5 2.5 4.5-5" />
</svg>
`,
  },
  {
    label: "Badge Card",
    code: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="320" height="120">
  <defs>
    <linearGradient id="card-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#1e293b" />
    </linearGradient>
  </defs>
  <rect width="320" height="120" rx="14" fill="url(#card-bg)" />
  <circle cx="52" cy="60" r="22" fill="#10b981" />
  <text x="90" y="55" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="18" font-weight="700">Scripta Badge</text>
  <text x="90" y="77" fill="#94a3b8" font-family="system-ui, sans-serif" font-size="12">Scalable vector graphic</text>
</svg>
`,
  },
  {
    label: "Geometric Art",
    code: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <rect width="240" height="240" rx="20" fill="#0f172a" />
  <circle cx="96" cy="96" r="56" fill="#38bdf8" fill-opacity="0.7" />
  <circle cx="144" cy="112" r="56" fill="#10b981" fill-opacity="0.7" />
  <circle cx="120" cy="152" r="50" fill="#a78bfa" fill-opacity="0.7" />
</svg>
`,
  },
];

const INLINE_TEXT_TAGS = new Set(["text", "tspan", "style", "title", "desc"]);
const STRIP_PREFIXES = ["inkscape:", "sodipodi:"];
const STRIP_NS_ATTRS = new Set(["xmlns:inkscape", "xmlns:sodipodi"]);

/**
 * Parses natural pixel dimensions from an `<svg>` element.
 * Ignores percentage widths/heights (e.g. `width="100%"`) and falls back to `viewBox`.
 */
export function parseSvgDimensions(svgEl: Element): SvgDimensions {
  const rawViewBox = svgEl.getAttribute("viewBox")?.trim() || null;
  let vbW: number | null = null;
  let vbH: number | null = null;

  if (rawViewBox) {
    const parts = rawViewBox.split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      vbW = parts[2];
      vbH = parts[3];
    }
  }

  const attrW = svgEl.getAttribute("width")?.trim() || "";
  const attrH = svgEl.getAttribute("height")?.trim() || "";
  const parsedW =
    attrW && !attrW.includes("%") ? Number.parseFloat(attrW) : NaN;
  const parsedH =
    attrH && !attrH.includes("%") ? Number.parseFloat(attrH) : NaN;

  const width =
    Number.isFinite(parsedW) && parsedW > 0 ? parsedW : vbW;
  const height =
    Number.isFinite(parsedH) && parsedH > 0 ? parsedH : vbH;

  return { width, height, viewBox: rawViewBox };
}

function extractXmlError(parserErrorEl: Element): SvgErrorInfo {
  const raw = (parserErrorEl.textContent || "Invalid SVG XML syntax").trim();
  const lineMatch =
    /line\s+(\d+)/i.exec(raw) ??
    /line\s+number\s+(\d+)/i.exec(raw) ??
    /(\d+):\d+/.exec(raw);
  const line = lineMatch ? Number.parseInt(lineMatch[1], 10) : null;

  // Pick the most concise human-readable line from browser parsererror output
  const compact = raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .find(
      (s) =>
        s.length > 0 &&
        !/^this page contains the following errors:?$/i.test(s) &&
        !/^below is a rendering of the page/i.test(s),
    );

  return {
    message: compact || "Invalid SVG XML syntax.",
    line: line && Number.isFinite(line) && line >= 1 ? line : null,
  };
}

function parseSvgDocument(
  rawContent: string,
): { ok: true; doc: Document; root: Element } | { ok: false; error: SvgErrorInfo } {
  if (typeof DOMParser === "undefined") {
    return {
      ok: false,
      error: { message: "XML parser is unavailable in this environment.", line: null },
    };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(rawContent, "image/svg+xml");
  const parserError = doc.querySelector("parsererror");
  if (parserError) {
    return { ok: false, error: extractXmlError(parserError) };
  }

  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== "svg") {
    return {
      ok: false,
      error: {
        message: "Root element must be <svg>.",
        line: 1,
      },
    };
  }

  return { ok: true, doc, root };
}

/**
 * Validates SVG XML syntax, extracts dimension/complexity metadata,
 * and sanitizes markup via DOMPurify for safe rendering.
 */
export function validateAndSanitizeSvg(rawContent: string): SvgProcessResult {
  const parsed = parseSvgDocument(rawContent);
  if (!parsed.ok) {
    return parsed;
  }

  const { root } = parsed;
  const dims = parseSvgDimensions(root);
  const elementCount = root.querySelectorAll("*").length + 1;
  const byteSize =
    typeof TextEncoder !== "undefined"
      ? new TextEncoder().encode(rawContent).length
      : rawContent.length;

  const cleanSvg = DOMPurify.sanitize(rawContent, {
    USE_PROFILES: { svg: true, svgFilters: true },
  });

  if (!cleanSvg.trim()) {
    return {
      ok: false,
      error: {
        message: "SVG markup was empty after sanitization.",
        line: null,
      },
    };
  }

  return {
    ok: true,
    cleanSvg,
    metadata: {
      width: dims.width,
      height: dims.height,
      viewBox: dims.viewBox,
      elementCount,
      byteSize,
    },
  };
}

function escapeXmlText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function escapeXmlAttr(value: string): string {
  return escapeXmlText(value).replaceAll('"', "&quot;");
}

function formatAttributes(el: Element): string {
  const parts: string[] = [];
  for (let i = 0; i < el.attributes.length; i++) {
    const attr = el.attributes[i];
    parts.push(`${attr.name}="${escapeXmlAttr(attr.value)}"`);
  }
  return parts.length > 0 ? ` ${parts.join(" ")}` : "";
}

function serializeFormattedNode(
  node: Node,
  depth: number,
  indentUnit: string,
): string {
  const pad = indentUnit.repeat(depth);

  if (node.nodeType === 8 /* COMMENT_NODE */) {
    return `${pad}<!--${node.nodeValue ?? ""}-->`;
  }

  if (node.nodeType !== 1 /* ELEMENT_NODE */) {
    const text = (node.nodeValue ?? "").trim();
    return text ? `${pad}${escapeXmlText(text)}` : "";
  }

  const el = node as Element;
  const tag = el.tagName;
  const attrs = formatAttributes(el);

  const meaningfulChildren = Array.from(el.childNodes).filter((child) => {
    if (child.nodeType === 3 /* TEXT_NODE */) {
      return (child.nodeValue ?? "").trim().length > 0;
    }
    return child.nodeType === 1 || child.nodeType === 8;
  });

  if (meaningfulChildren.length === 0) {
    return `${pad}<${tag}${attrs} />`;
  }

  const isInlineText = INLINE_TEXT_TAGS.has(tag.toLowerCase());
  const hasOnlyText = meaningfulChildren.every((c) => c.nodeType === 3);

  if (isInlineText && hasOnlyText) {
    const inner = meaningfulChildren
      .map((c) => escapeXmlText((c.nodeValue ?? "").trim()))
      .join("");
    return `${pad}<${tag}${attrs}>${inner}</${tag}>`;
  }

  const lines: string[] = [`${pad}<${tag}${attrs}>`];
  for (const child of meaningfulChildren) {
    const serialized = serializeFormattedNode(child, depth + 1, indentUnit);
    if (serialized) lines.push(serialized);
  }
  lines.push(`${pad}</${tag}>`);
  return lines.join("\n");
}

/**
 * Pretty-prints valid SVG XML markup using the specified indentation width.
 * Returns `null` if the input is not valid SVG XML.
 */
export function formatSvgMarkup(
  rawContent: string,
  tabSize = 2,
): string | null {
  const parsed = parseSvgDocument(rawContent);
  if (!parsed.ok) return null;

  const indentUnit = " ".repeat(Math.max(1, Math.min(8, Math.round(tabSize))));
  return `${serializeFormattedNode(parsed.root, 0, indentUnit)}\n`;
}

function serializeMinifiedNode(node: Node, preserveText: boolean): string {
  if (node.nodeType === 8 /* COMMENT_NODE */) {
    return "";
  }

  if (node.nodeType === 3 /* TEXT_NODE */) {
    const raw = node.nodeValue ?? "";
    if (preserveText) {
      return escapeXmlText(raw.trim().replace(/\s+/g, " "));
    }
    return "";
  }

  if (node.nodeType !== 1 /* ELEMENT_NODE */) {
    return "";
  }

  const el = node as Element;
  const tagLower = el.tagName.toLowerCase();
  if (tagLower === "metadata") {
    return "";
  }

  const attrParts: string[] = [];
  for (let i = 0; i < el.attributes.length; i++) {
    const attr = el.attributes[i];
    const nameLower = attr.name.toLowerCase();
    if (
      STRIP_NS_ATTRS.has(nameLower) ||
      STRIP_PREFIXES.some((prefix) => nameLower.startsWith(prefix))
    ) {
      continue;
    }
    attrParts.push(`${attr.name}="${escapeXmlAttr(attr.value)}"`);
  }
  const attrs = attrParts.length > 0 ? ` ${attrParts.join(" ")}` : "";

  const childPreserve = preserveText || INLINE_TEXT_TAGS.has(tagLower);
  const inner = Array.from(el.childNodes)
    .map((child) => serializeMinifiedNode(child, childPreserve))
    .join("");

  if (!inner) {
    return `<${el.tagName}${attrs}/>`;
  }
  return `<${el.tagName}${attrs}>${inner}</${el.tagName}>`;
}

/**
 * Minifies valid SVG XML markup by removing comments, `<metadata>`, editor-specific
 * `inkscape:*`/`sodipodi:*` attributes, and inter-tag whitespace.
 * Returns `null` if the input is not valid SVG XML.
 */
export function minifySvgMarkup(rawContent: string): string | null {
  const parsed = parseSvgDocument(rawContent);
  if (!parsed.ok) return null;

  return serializeMinifiedNode(parsed.root, false);
}
