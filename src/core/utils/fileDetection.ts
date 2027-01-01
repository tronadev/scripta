import type { SupportedLanguage, PreviewType } from "../types/file.types";
import {
  LANGUAGE_REGISTRY,
  resolveLanguageByExtension,
} from "../languages/languageRegistry";

export function detectLanguageFromFilename(filename: string): {
  language: SupportedLanguage;
  previewType: PreviewType;
} {
  const dotIdx = filename.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === filename.length - 1) {
    return { language: "plaintext", previewType: "text" };
  }

  const ext = filename.substring(dotIdx + 1).toLowerCase();
  return resolveLanguageByExtension(ext);
}

export function getDefaultExtensionForLanguage(
  lang: SupportedLanguage,
): string {
  return LANGUAGE_REGISTRY[lang]?.defaultExtension ?? "txt";
}

export function replaceFileExtension(filename: string, newExt: string): string {
  const dotIdx = filename.lastIndexOf(".");
  if (dotIdx > 0) {
    return `${filename.substring(0, dotIdx)}.${newExt}`;
  }
  return `${filename}.${newExt}`;
}

export function getPreviewTypeForLanguage(
  lang: SupportedLanguage,
): PreviewType {
  return LANGUAGE_REGISTRY[lang]?.defaultPreviewType ?? "none";
}

const LANGUAGE_DISPLAY_NAMES: Partial<Record<SupportedLanguage, string>> = {
  javascript: "JavaScript",
  typescript: "TypeScript",
  markdown: "Markdown",
  mermaid: "Mermaid",
  python: "Python",
  json: "JSON",
  html: "HTML",
  css: "CSS",
  svg: "SVG",
  csv: "CSV",
  latex: "LaTeX",
  plaintext: "Plain Text",
};

export function formatLanguageDisplayName(lang: SupportedLanguage): string {
  return (
    LANGUAGE_DISPLAY_NAMES[lang] ??
    lang.charAt(0).toUpperCase() + lang.slice(1)
  );
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function detectLineEnding(content: string): "CRLF" | "LF" {
  return content.includes("\r\n") ? "CRLF" : "LF";
}

export type LanguageDetectionConfidence = "high" | "medium";

export interface ContentLanguageDetection {
  language: SupportedLanguage;
  confidence: LanguageDetectionConfidence;
}

const MAX_JSON_PARSE_BYTES = 200_000;
const CONTENT_SAMPLE_LIMIT = 8192;

const MERMAID_HEADER_RE =
  /^(?:graph\s+(?:TD|TB|BT|RL|LR)|flowchart\s+(?:TD|TB|BT|RL|LR)|sequenceDiagram|classDiagram(?:-v2)?|stateDiagram(?:-v2)?|erDiagram|journey|gantt|pie(?:\s+title)?|gitGraph|mindmap|timeline|quadrantChart|sankey-beta|xychart-beta|block-beta|kanban|architecture-beta)\b/;

const HTML_STRUCTURAL_TAG_RE =
  /<(div|section|article|main|header|footer|nav|ul|ol|li|p|span|table|body|head|script|style|h[1-6]|form|button)\b[^>]*>[\s\S]*?<\/\1>/i;

const HTML_CLOSING_TAG_RE =
  /<\/(div|section|article|main|header|footer|nav|ul|ol|li|p|span|table|thead|tbody|tr|td|th|body|head|script|style|h[1-6]|form|button|label)>/gi;

const TIE_BREAK_ORDER: SupportedLanguage[] = [
  "typescript",
  "javascript",
  "python",
  "latex",
  "markdown",
  "html",
  "css",
  "csv",
];

function stripFencedCodeBlocks(sample: string): string {
  const withoutClosed = sample
    .replace(/```[\s\S]*?```/g, "")
    .replace(/~~~[\s\S]*?~~~/g, "");
  // If sample truncation cut off a closing fence, strip the trailing open block too.
  return withoutClosed.replace(/(?:^|\n)(?:```|~~~)[^\n]*\n[\s\S]*$/, "");
}

function getFirstMermaidContentLine(sample: string): string | null {
  const lines = sample.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("%%")) continue;
    return line;
  }
  return null;
}

function scoreCsv(sample: string): number {
  const lines = sample
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, 10);

  if (lines.length < 3) return 0;

  const avgLineLength =
    lines.reduce((sum, line) => sum + line.length, 0) / lines.length;

  for (const del of [",", "\t", ";"] as const) {
    const counts = lines.map((line) => line.split(del).length - 1);
    const firstCount = counts[0];
    if (firstCount < 1 || !counts.every((c) => c === firstCount)) continue;

    if (del === ";") {
      const trailingSemicolons = lines.filter((line) =>
        line.endsWith(";"),
      ).length;
      if (trailingSemicolons > lines.length / 2) continue;
    }

    if (del === ",") {
      if (avgLineLength > 160) continue;
      if (firstCount === 1) {
        const sentenceLines = lines.filter((line) => /[.!?]$/.test(line)).length;
        if (sentenceLines > lines.length / 2) continue;
      }
    }

    return firstCount >= 2 ? 4 : 3;
  }

  return 0;
}

/**
 * Two-tier content language detector with bounded scanning:
 * - Tier 1: High-confidence anchored structural signatures.
 * - Tier 2: Evidence-based scoring across potentially overlapping languages.
 */
export function detectLanguageFromContentDetailed(
  content: string,
): ContentLanguageDetection | null {
  const trimmed =
    content.length <= MAX_JSON_PARSE_BYTES
      ? content.trim()
      : content.slice(0, CONTENT_SAMPLE_LIMIT).trim();

  const sample =
    trimmed.length > CONTENT_SAMPLE_LIMIT
      ? trimmed.slice(0, CONTENT_SAMPLE_LIMIT)
      : trimmed;

  if (sample.length < 5) return null;

  // --- Tier 1: High-confidence anchored whole-document signatures ---

  // 1. JSON
  if (
    content.length <= MAX_JSON_PARSE_BYTES &&
    ((trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]")))
  ) {
    try {
      JSON.parse(trimmed);
      return { language: "json", confidence: "high" };
    } catch {
      // Fall through to partial JSON check below
    }
  }
  if (/^\{\s*"[^"\n]+"\s*:/.test(sample)) {
    return { language: "json", confidence: "medium" };
  }

  // 2. Standalone SVG
  if (
    /^(?:<\?xml[\s\S]*?\?>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg(?:\s|>)/i.test(
      sample,
    ) &&
    (/<\/svg>\s*$/i.test(trimmed) ||
      /<svg[^>]*\/>/i.test(sample) ||
      (content.length > CONTENT_SAMPLE_LIMIT &&
        /xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(sample)))
  ) {
    return { language: "svg", confidence: "high" };
  }

  // 3. Explicit HTML document
  if (
    /^(?:<!--[\s\S]*?-->\s*)*(?:<!doctype\s+html\b|<html(?:\s|>))/i.test(sample)
  ) {
    return { language: "html", confidence: "high" };
  }

  // 4. LaTeX document
  if (/\\documentclass(?:\[[^\]]*\])?\{|\\begin\{document\}/m.test(sample)) {
    return { language: "latex", confidence: "high" };
  }

  // 5. Mermaid diagram header (skipping blank lines and %% comments)
  const firstMermaidLine = getFirstMermaidContentLine(sample);
  if (firstMermaidLine && MERMAID_HEADER_RE.test(firstMermaidLine)) {
    return { language: "mermaid", confidence: "high" };
  }

  // --- Tier 2: Evidence-based scoring (medium confidence) ---
  const withoutFencedCode = stripFencedCodeBlocks(sample);
  const withoutInlineCode = withoutFencedCode.replace(/`[^`\n]+`/g, "");
  const scores: Partial<Record<SupportedLanguage, number>> = {};

  // Markdown
  let mdScore = 0;
  if (
    /(?:^|\n)(?:```|~~~)[a-zA-Z0-9_-]*\r?\n[\s\S]*?\r?\n(?:```|~~~)(?:\r?\n|$)/.test(
      sample,
    )
  ) {
    mdScore += 4;
  }
  if (/^#{2,6}\s+\S/m.test(withoutFencedCode)) mdScore += 3;
  if (/^#\s+\S/m.test(withoutFencedCode)) mdScore += 2;
  if (/\[[^\]\n]+\]\((?:https?:\/\/|#|\/)[^)\s]+\)/.test(withoutInlineCode)) {
    mdScore += 3;
  }
  if (
    /^>\s*\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/im.test(
      withoutFencedCode,
    )
  ) {
    mdScore += 4;
  }
  if (/^\|.+\|\s*\r?\n\|[\s:|-]+\|/m.test(withoutFencedCode)) mdScore += 4;
  if (/^\s*[-*+]\s+\[[ xX]\]\s+\S/m.test(withoutFencedCode)) mdScore += 3;
  if (/^\s*[-*+]\s+\S.*\r?\n\s*[-*+]\s+\S/m.test(withoutFencedCode)) {
    mdScore += 2;
  }
  if (/\*\*[^*\n]+\*\*/.test(withoutInlineCode)) mdScore += 1;
  if (/^>\s+\S/m.test(withoutFencedCode)) mdScore += 1;
  if (mdScore > 0) scores.markdown = mdScore;

  // Python (line-anchored outside fenced/inline code so English prose never triggers)
  let pyScore = 0;
  if (/^\s*(?:async\s+)?def\s+[a-zA-Z_]\w*\s*\(/m.test(withoutFencedCode)) {
    pyScore += 4;
  }
  if (
    /^\s*class\s+[a-zA-Z_]\w*\s*(?:\([^)]*\))?\s*:/m.test(withoutFencedCode)
  ) {
    pyScore += 4;
  }
  if (/^\s*if\s+__name__\s*==\s*['"]__main__['"]\s*:/m.test(withoutFencedCode)) {
    pyScore += 5;
  }
  if (/^\s*from\s+[a-zA-Z_][\w.]*\s+import\s+\w+/m.test(withoutFencedCode)) {
    pyScore += 4;
  }
  if (
    /^\s*import\s+(?:sys|os|math|random|json|time|re|datetime|pathlib|typing|collections|itertools|functools|asyncio|unittest|pytest)\b/m.test(
      withoutFencedCode,
    )
  ) {
    pyScore += 4;
  }
  if (/^\s*elif\s+.+:/m.test(withoutFencedCode)) pyScore += 3;
  if (/\bprint\s*\(/.test(withoutInlineCode)) pyScore += 2;
  if (
    /^\s*[a-zA-Z_]\w*\s*=\s*(?:input|int|float|str)\s*\(/m.test(
      withoutFencedCode,
    )
  ) {
    pyScore += 2;
  }
  if (pyScore > 0) scores.python = pyScore;

  // JavaScript / TypeScript
  let jsScore = 0;
  if (
    /^\s*import\s+(?:type\s+)?(?:[\w*{}\s,]+\s+from\s+)?['"][^'"]+['"]/m.test(
      withoutFencedCode,
    )
  ) {
    jsScore += 4;
  }
  if (
    /^\s*export\s+(?:default\s+)?(?:async\s+)?(?:const|let|var|function|class|interface|type|enum)\b/m.test(
      withoutFencedCode,
    )
  ) {
    jsScore += 4;
  }
  if (/^\s*(?:async\s+)?function\s+[a-zA-Z_$][\w$]*\s*\(/m.test(withoutFencedCode)) {
    jsScore += 3;
  }
  if (
    /\b(?:const|let|var)\s+[a-zA-Z_$][\w$]*\s*(?::[^=\n]+)?=\s*(?:async\s+)?(?:\([^)]*\)|[a-zA-Z_$][\w$]*)\s*=>/m.test(
      withoutFencedCode,
    )
  ) {
    jsScore += 3;
  }
  if (/\bconsole\.(?:log|error|warn|info|debug)\s*\(/.test(withoutFencedCode)) {
    jsScore += 2;
  }
  if (/^\s*(?:const|let)\s+[a-zA-Z_$][\w$]*\s*=/m.test(withoutFencedCode)) {
    jsScore += 2;
  }

  let tsBonus = 0;
  if (
    /^\s*(?:export\s+)?interface\s+[A-Z_]\w*\s*(?:<[^>]+>)?\s*(?:extends\s+[^{]+)?\{/m.test(
      withoutFencedCode,
    )
  ) {
    tsBonus += 4;
  }
  if (
    /^\s*(?:export\s+)?type\s+[A-Z_]\w*\s*(?:<[^>]+>)?\s*=/m.test(
      withoutFencedCode,
    )
  ) {
    tsBonus += 4;
  }
  if (
    /:\s*(?:string|number|boolean|void|unknown|never|Record<|Array<|Promise<)/.test(
      withoutFencedCode,
    )
  ) {
    tsBonus += 2;
  }

  if (tsBonus >= 4 || (jsScore > 0 && tsBonus >= 2)) {
    scores.typescript = jsScore + tsBonus;
  } else if (jsScore > 0) {
    scores.javascript = jsScore;
  }

  // HTML fragment
  if (HTML_STRUCTURAL_TAG_RE.test(withoutFencedCode)) {
    let htmlScore = 3;
    const distinctClosingTags = new Set(
      Array.from(withoutFencedCode.matchAll(HTML_CLOSING_TAG_RE), (m) =>
        m[1].toLowerCase(),
      ),
    );
    if (
      /<(?:head|body|style|script|meta|link)\b/i.test(withoutFencedCode) ||
      distinctClosingTags.size >= 3
    ) {
      htmlScore += 2;
    }
    scores.html = htmlScore;
  }

  // CSS
  let cssScore = 0;
  if (
    /^[ \t]*(?:[.#@:]?[a-zA-Z_][\w-]*|\*)[^{}\n]*\{[^}]*\b(?:color|background(?:-color)?|margin|padding|display|position|flex|grid|border|font-size|font-family|width|height|gap|align-items|justify-content)\s*:/m.test(
      withoutFencedCode,
    )
  ) {
    cssScore += 4;
  }
  if (/^\s*@(?:media|keyframes|layer|supports|import)\b/m.test(withoutFencedCode)) {
    cssScore += 3;
  }
  if (cssScore > 0) scores.css = cssScore;

  // LaTeX fragment
  if (
    /\\(?:usepackage|section\*?\{|subsection\*?\{|begin\{(?:equation|align\*?|tabular|figure|itemize|enumerate|tikzpicture|theorem|proof)\})/.test(
      withoutInlineCode,
    )
  ) {
    scores.latex = 4;
  }

  // CSV / TSV
  const csvScore = scoreCsv(sample);
  if (csvScore > 0) scores.csv = csvScore;

  let bestLanguage: SupportedLanguage | null = null;
  let bestScore = 1;
  for (const lang of TIE_BREAK_ORDER) {
    const score = scores[lang] ?? 0;
    if (score > bestScore) {
      bestScore = score;
      bestLanguage = lang;
    }
  }

  if (!bestLanguage) return null;
  return { language: bestLanguage, confidence: "medium" };
}

/**
 * Heuristic detector that inspects content body to suggest language if mismatched.
 */
export function detectLanguageFromContent(
  content: string,
): SupportedLanguage | null {
  return detectLanguageFromContentDetailed(content)?.language ?? null;
}

export function shouldSuggestLanguage(params: {
  filename: string;
  currentLanguage: SupportedLanguage;
  previewType?: PreviewType;
  detection: ContentLanguageDetection | null;
}): boolean {
  const { filename, currentLanguage, previewType, detection } = params;
  if (!detection || previewType === "image") return false;
  if (detection.language === currentLanguage) return false;

  const fromFilename = detectLanguageFromFilename(filename);
  const hasExplicitMatchingExtension =
    fromFilename.language !== "plaintext" &&
    fromFilename.language !== "other" &&
    fromFilename.language === currentLanguage;

  if (hasExplicitMatchingExtension) {
    return detection.confidence === "high";
  }

  return true;
}
