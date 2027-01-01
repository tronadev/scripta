import type { FileTab } from "../../../core/types/file.types";

export type CssCanvasTheme = "auto" | "light" | "dark" | "checkerboard";

export type TabAssetRef = Pick<FileTab, "id" | "name" | "content">;

export interface ResolvedHtmlResult {
  html: string;
  linkedCssNames: string[];
  linkedCssIds: string[];
}

export interface TargetHtmlResolution {
  tab: TabAssetRef;
  linkedViaTag: boolean;
}

export interface CompileCssPreviewOptions {
  cssContent: string;
  cssTabName: string;
  htmlContent: string;
  siblingCssTabs?: readonly TabAssetRef[];
  canvasTheme?: CssCanvasTheme;
  resolvedAppTheme?: "dark" | "light";
}

const EXTERNAL_PROTOCOL_RE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
const FULL_HTML_DOC_RE = /<!doctype\s+html|<html[\s>]/i;
const COMMENT_OR_LINK_TAG_RE = /<!--[\s\S]*?-->|<link\b[^>]*>/gi;
const ATTR_RE = /([a-zA-Z_:][-a-zA-Z0-9_.:]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;

/**
 * Escapes closing `</style` sequences so injected CSS cannot break out of `<style>`.
 */
export function escapeStyleContent(css: string): string {
  return css.replace(/<\/style/gi, "<\\/style");
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Normalizes a local stylesheet href to its lowercased basename.
 * Returns null for external URLs (`http:`, `https:`, `//`, `data:`, etc.).
 */
export function normalizeLocalStylesheetName(rawHref: string): string | null {
  const trimmed = rawHref.trim();
  if (!trimmed || EXTERNAL_PROTOCOL_RE.test(trimmed)) return null;

  const withoutQueryOrHash = trimmed.split(/[?#]/, 1)[0]?.trim() ?? "";
  if (!withoutQueryOrHash) return null;

  const cleaned = withoutQueryOrHash
    .replace(/^(\.\/|\/)+/, "")
    .replace(/\\/g, "/");
  const segments = cleaned.split("/").filter(Boolean);
  const basename = segments[segments.length - 1];
  return basename ? basename.toLowerCase() : null;
}

function parseTagAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  ATTR_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ATTR_RE.exec(tag)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[key] = val;
  }
  return attrs;
}

function isStylesheetLinkTag(attrs: Record<string, string>): boolean {
  const rel = attrs.rel?.toLowerCase();
  if (!rel) return false;
  return rel.split(/\s+/).includes("stylesheet");
}

/**
 * Extracts normalized local stylesheet basenames referenced by `<link rel="stylesheet">`
 * tags, ignoring HTML comments and external URLs.
 */
export function extractLinkedStylesheetHrefs(html: string): string[] {
  const results: string[] = [];
  const seen = new Set<string>();
  COMMENT_OR_LINK_TAG_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = COMMENT_OR_LINK_TAG_RE.exec(html)) !== null) {
    const token = match[0];
    if (token.startsWith("<!--")) continue;

    const attrs = parseTagAttributes(token);
    if (!isStylesheetLinkTag(attrs) || !attrs.href) continue;

    const normalized = normalizeLocalStylesheetName(attrs.href);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      results.push(normalized);
    }
  }
  return results;
}

export function isFullHtmlDocument(html: string): boolean {
  return FULL_HTML_DOC_RE.test(html);
}

/**
 * Replaces `<link rel="stylesheet" href="...">` tags that match sibling CSS tabs
 * in the same TabGroup with inline `<style>` tags during preview compilation.
 * Never mutates the original tab content.
 */
export function resolveHtmlWithGroupedCss(
  html: string,
  siblingCssTabs: readonly TabAssetRef[],
): ResolvedHtmlResult {
  if (!html || siblingCssTabs.length === 0) {
    return { html, linkedCssNames: [], linkedCssIds: [] };
  }

  const cssByBasename = new Map<string, TabAssetRef>();
  for (const cssTab of siblingCssTabs) {
    const key = normalizeLocalStylesheetName(cssTab.name);
    if (key && !cssByBasename.has(key)) {
      cssByBasename.set(key, cssTab);
    }
  }

  if (cssByBasename.size === 0) {
    return { html, linkedCssNames: [], linkedCssIds: [] };
  }

  const linkedCssNames: string[] = [];
  const linkedCssIds: string[] = [];
  const seenIds = new Set<string>();

  const resolvedHtml = html.replace(COMMENT_OR_LINK_TAG_RE, (token) => {
    if (token.startsWith("<!--")) return token;

    const attrs = parseTagAttributes(token);
    if (!isStylesheetLinkTag(attrs) || !attrs.href) return token;

    const targetName = normalizeLocalStylesheetName(attrs.href);
    if (!targetName) return token;

    const matchedTab = cssByBasename.get(targetName);
    if (!matchedTab) return token;

    if (!seenIds.has(matchedTab.id)) {
      seenIds.add(matchedTab.id);
      linkedCssIds.push(matchedTab.id);
      linkedCssNames.push(matchedTab.name);
    }

    return `<style data-scripta-linked-css="${escapeAttr(matchedTab.name)}">\n${escapeStyleContent(matchedTab.content)}\n</style>`;
  });

  return { html: resolvedHtml, linkedCssNames, linkedCssIds };
}

/**
 * Selects the target HTML tab inside a CSS tab's TabGroup:
 * 1. Explicit `preferredHtmlTabId` if still present in group
 * 2. First HTML tab whose `<link rel="stylesheet">` references `cssTab.name`
 * 3. First HTML tab in the group
 */
export function findTargetHtmlInGroup(
  cssTab: Pick<FileTab, "id" | "name">,
  siblingHtmlTabs: readonly TabAssetRef[],
  preferredHtmlTabId?: string,
): TargetHtmlResolution | null {
  if (siblingHtmlTabs.length === 0) return null;

  const cssBasename = normalizeLocalStylesheetName(cssTab.name);
  const checkLinked = (htmlTab: TabAssetRef): boolean => {
    if (!cssBasename) return false;
    return extractLinkedStylesheetHrefs(htmlTab.content).includes(cssBasename);
  };

  if (preferredHtmlTabId) {
    const preferred = siblingHtmlTabs.find((t) => t.id === preferredHtmlTabId);
    if (preferred) {
      return { tab: preferred, linkedViaTag: checkLinked(preferred) };
    }
  }

  const explicitlyLinked = siblingHtmlTabs.find(checkLinked);
  if (explicitlyLinked) {
    return { tab: explicitlyLinked, linkedViaTag: true };
  }

  return { tab: siblingHtmlTabs[0], linkedViaTag: false };
}

function injectStyleIntoFullHtml(
  html: string,
  css: string,
  attrName: string,
  cssTabName: string,
): string {
  const styleTag = `<style ${attrName}="${escapeAttr(cssTabName)}">\n${escapeStyleContent(css)}\n</style>`;

  if (/<\/head\s*>/i.test(html)) {
    return html.replace(/<\/head\s*>/i, (closeHead) => `${styleTag}\n${closeHead}`);
  }
  if (/<body\b[^>]*>/i.test(html)) {
    return html.replace(/<body\b[^>]*>/i, (openBody) => `${openBody}\n${styleTag}`);
  }
  return `${styleTag}\n${html}`;
}

function getFragmentCanvasCss(
  canvasTheme: CssCanvasTheme,
  resolvedAppTheme: "dark" | "light",
): string {
  const effectiveTheme = canvasTheme === "auto" ? resolvedAppTheme : canvasTheme;

  if (effectiveTheme === "light") {
    return `background: #f8fafc;\n      color: #0f172a;`;
  }
  if (effectiveTheme === "checkerboard") {
    return `background-color: #ffffff;
      background-image: linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%);
      background-size: 16px 16px;
      background-position: 0 0, 0 8px, 8px -8px, -8px 0px;
      color: #0f172a;`;
  }
  return `background: #0f172a;\n      color: #e2e8f0;`;
}

/**
 * Compiles CSS + target HTML into a sandboxed `srcDoc` string.
 * - Full HTML documents get grouped `<link>` resolution + smart `<style>` injection
 *   without overriding their own layout.
 * - HTML fragments get wrapped in a minimal canvas styled by `canvasTheme`.
 */
export function compileCssPreviewDoc({
  cssContent,
  cssTabName,
  htmlContent,
  siblingCssTabs = [],
  canvasTheme = "auto",
  resolvedAppTheme = "dark",
}: CompileCssPreviewOptions): string {
  const activeCssRef: TabAssetRef = {
    id: "__active_css__",
    name: cssTabName,
    content: cssContent,
  };

  if (isFullHtmlDocument(htmlContent)) {
    const allCss = [
      activeCssRef,
      ...siblingCssTabs.filter(
        (t) =>
          normalizeLocalStylesheetName(t.name) !==
          normalizeLocalStylesheetName(cssTabName),
      ),
    ];
    const resolved = resolveHtmlWithGroupedCss(htmlContent, allCss);
    if (resolved.linkedCssIds.includes(activeCssRef.id)) {
      return resolved.html;
    }
    return injectStyleIntoFullHtml(
      resolved.html,
      cssContent,
      "data-scripta-active-css",
      cssTabName,
    );
  }

  const canvasStyles = getFragmentCanvasCss(canvasTheme, resolvedAppTheme);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      ${canvasStyles}
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
  </style>
  <style data-scripta-active-css="${escapeAttr(cssTabName)}">
${escapeStyleContent(cssContent)}
  </style>
</head>
<body>
${htmlContent}
</body>
</html>`;
}
