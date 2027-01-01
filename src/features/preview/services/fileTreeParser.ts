/**
 * Pure, zero-dependency parser and conservative detector for directory tree
 * listings inside Markdown fenced code blocks.
 *
 * Supports:
 * - Unicode box-drawing (`├──`, `└──`, `│`) from Linux/macOS `tree` and AI output
 * - Linux ASCII (`|--`, `` `-- ``, `|`) from `tree --charset=ascii`
 * - Windows ASCII (`+---`, `\---`, `|`, spacer lines, preamble) from `tree /F /A`
 * - Indentation-only trees (2/4 spaces or tabs) ONLY when fence language is explicit
 * - Inline annotations (`# comment` or `// comment`) after whitespace
 */

export type FileTreeStyle = "unicode" | "ascii" | "indent";

export interface FileTreeNode {
  name: string;
  kind: "folder" | "file";
  comment?: string;
  children: FileTreeNode[];
}

export interface FileTreeParseResult {
  nodes: FileTreeNode[];
  detectedStyle: FileTreeStyle;
  stats: {
    folders: number;
    files: number;
  };
}

export interface ParseFileTreeOptions {
  /** Allow parsing indentation-only trees without box-drawing/ASCII connectors. */
  allowIndentOnly?: boolean;
}

const EXPLICIT_TREE_LANGUAGES = new Set([
  "tree",
  "filetree",
  "file-tree",
  "dir",
  "directory",
  "dirtree",
]);

const AUTO_DETECT_LANGUAGES = new Set([
  "",
  "text",
  "txt",
  "plaintext",
  "plain",
]);

// Matches optional leading guide prefix, a tree branch connector, trailing spaces, and label.
const CONNECTOR_RE = /^([\s|│]*?)([├└][─-]+|[+\\|`]-{2,})([ \t]*)(.*)$/;
const UNICODE_CONNECTOR_RE = /[├└]/;
const WINDOWS_DIR_CONNECTOR_RE = /^[+\\]-{2,}$/;

// Pure guide/whitespace spacer lines (common in Windows `tree /F /A` output).
const GUIDE_SPACER_RE = /^[\s|│]+$/;

// Windows `tree /F /A` preamble lines.
const WINDOWS_PREAMBLE_RE =
  /^(?:folder\s+path\s+listing(?:\s+for\s+volume\b.*)?|volume\s+serial\s+number\s+is\s+[0-9a-f-]+)$/i;

// Trailing summary emitted by GNU/BSD/Windows `tree`.
const TREE_SUMMARY_RE =
  /^\d+\s+director(?:y|ies)(?:,\s*\d+\s+files?)?$|^\d+\s+files?$/i;

// Markdown pipe table heuristics (to prevent false positives in auto-detect).
const MD_TABLE_SEP_RE = /^\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?$/;
const MD_TABLE_ROW_RE = /^\|.+\|$/;

// Guide-indented non-connector line (e.g. Windows `|   package.json`).
const GUIDE_CHILD_RE = /^([\s|│]*[|│][ \t]+)([^\s|│].*)$/;
const SPACE_INDENT_RE = /^([ \t]+)(\S.*)$/;
const INDENT_BULLET_RE = /^[-*]\s+/;

// Inline comment delimiter preceded by at least one whitespace character.
const INLINE_COMMENT_RE = /^(.+?)\s+(?:#|\/\/)\s*(.+)$/;

// Common root labels that should always be classified as folders.
const ROOT_FOLDER_RE = /^(?:\.{1,2}[/\\]?|[A-Za-z]:[/\\.]?)$/;

function normalizeLine(rawLine: string): string {
  return rawLine.replace(/\r$/, "").replace(/\t/g, "    ");
}

/**
 * Splits a raw tree label into clean name and optional inline `#` / `//` comment.
 */
export function splitNameAndComment(rawLabel: string): {
  name: string;
  comment?: string;
} {
  const trimmed = rawLabel.trim();
  const match = INLINE_COMMENT_RE.exec(trimmed);
  if (!match) {
    return { name: trimmed };
  }
  const name = match[1].trim();
  const comment = match[2].trim();
  if (!name || !comment) {
    return { name: trimmed };
  }
  return { name, comment };
}

/** Returns true if the fenced code language explicitly requests file tree rendering. */
export function isExplicitFileTreeLanguage(lang: string): boolean {
  return EXPLICIT_TREE_LANGUAGES.has(lang.trim().toLowerCase());
}

/** Returns true if the fenced code language is eligible for auto-detection. */
export function isAutoDetectFileTreeLanguage(lang: string): boolean {
  return AUTO_DETECT_LANGUAGES.has(lang.trim().toLowerCase());
}

/**
 * Strips Windows `tree` preamble, blank lines, guide spacer lines, and optional
 * trailing summary line from normalized lines.
 */
function preprocessLines(rawText: string): {
  lines: string[];
  hasUnicode: boolean;
  hasAscii: boolean;
  connectorCount: number;
} {
  const normalized = rawText.split("\n").map(normalizeLine);
  let start = 0;

  while (
    start < normalized.length &&
    (!normalized[start].trim() || WINDOWS_PREAMBLE_RE.test(normalized[start].trim()))
  ) {
    start += 1;
  }

  let end = normalized.length;
  while (end > start && !normalized[end - 1].trim()) {
    end -= 1;
  }
  if (end > start && TREE_SUMMARY_RE.test(normalized[end - 1].trim())) {
    end -= 1;
  }

  const lines: string[] = [];
  let hasUnicode = false;
  let hasAscii = false;
  let connectorCount = 0;

  for (let i = start; i < end; i++) {
    const line = normalized[i];
    if (!line.trim() || GUIDE_SPACER_RE.test(line)) continue;

    const connMatch = CONNECTOR_RE.exec(line);
    if (connMatch && connMatch[4].trim().length > 0) {
      connectorCount += 1;
      if (UNICODE_CONNECTOR_RE.test(connMatch[2])) {
        hasUnicode = true;
      } else {
        hasAscii = true;
      }
    }
    lines.push(line);
  }

  return { lines, hasUnicode, hasAscii, connectorCount };
}

/**
 * Conservative heuristic to decide whether an unlabeled or `text` code block
 * represents a directory tree.
 */
export function isLikelyFileTree(rawText: string): boolean {
  if (!rawText || !rawText.trim()) return false;
  const { lines, connectorCount } = preprocessLines(rawText);
  if (lines.length < 2 || connectorCount < 2) return false;

  let tableRows = 0;
  for (const line of lines) {
    const trimmed = line.trim();
    if (MD_TABLE_SEP_RE.test(trimmed)) return false;
    if (MD_TABLE_ROW_RE.test(trimmed)) tableRows += 1;
  }
  if (tableRows >= 2) return false;

  let treeLikeLines = 0;
  let seenConnector = false;
  let hasRoot = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const connMatch = CONNECTOR_RE.exec(line);
    if (connMatch && connMatch[4].trim().length > 0) {
      seenConnector = true;
      treeLikeLines += 1;
      continue;
    }
    if (GUIDE_CHILD_RE.test(line)) {
      treeLikeLines += 1;
      continue;
    }
    if (i === 0 && !seenConnector && !/^\s/.test(line) && line.trim().length <= 120) {
      hasRoot = true;
      treeLikeLines += 1;
      continue;
    }
    if (seenConnector && SPACE_INDENT_RE.test(line)) {
      treeLikeLines += 1;
    }
  }

  const ratio = treeLikeLines / lines.length;
  return ratio >= 0.8 && (hasRoot || connectorCount >= 2);
}

/**
 * Determines whether a fenced code block should be rendered as an interactive
 * File Tree based on its language tag and content.
 */
export function shouldRenderAsFileTree(lang: string, rawText: string): boolean {
  if (isExplicitFileTreeLanguage(lang)) {
    return parseFileTree(rawText, { allowIndentOnly: true }) !== null;
  }
  if (isAutoDetectFileTreeLanguage(lang)) {
    return isLikelyFileTree(rawText);
  }
  return false;
}

interface RawEntry {
  rawName: string;
  comment?: string;
  prefixLen: number;
  labelCol: number;
  hasConnector: boolean;
  isWindowsDirConnector: boolean;
}

function parseEntry(line: string, indentOnly: boolean): RawEntry | null {
  if (!indentOnly) {
    const connMatch = CONNECTOR_RE.exec(line);
    if (connMatch && connMatch[4].trim().length > 0) {
      const prefix = connMatch[1];
      const connector = connMatch[2];
      const afterSpace = connMatch[3];
      const { name, comment } = splitNameAndComment(connMatch[4]);
      if (!name) return null;
      return {
        rawName: name,
        comment,
        prefixLen: prefix.length,
        labelCol: prefix.length + connector.length + afterSpace.length,
        hasConnector: true,
        isWindowsDirConnector: WINDOWS_DIR_CONNECTOR_RE.test(connector),
      };
    }

    const guideMatch = GUIDE_CHILD_RE.exec(line);
    if (guideMatch) {
      const { name, comment } = splitNameAndComment(guideMatch[2]);
      if (!name) return null;
      return {
        rawName: name,
        comment,
        prefixLen: guideMatch[1].length,
        labelCol: guideMatch[1].length,
        hasConnector: false,
        isWindowsDirConnector: false,
      };
    }

    const indentMatch = SPACE_INDENT_RE.exec(line);
    if (indentMatch) {
      const { name, comment } = splitNameAndComment(indentMatch[2]);
      if (!name) return null;
      return {
        rawName: name,
        comment,
        prefixLen: indentMatch[1].length,
        labelCol: indentMatch[1].length,
        hasConnector: false,
        isWindowsDirConnector: false,
      };
    }
  } else {
    const leadingMatch = /^([ \t]*)(.*)$/.exec(line);
    if (!leadingMatch) return null;
    const indent = leadingMatch[1];
    let rest = leadingMatch[2].trim();
    if (!rest) return null;
    if (INDENT_BULLET_RE.test(rest)) {
      rest = rest.replace(INDENT_BULLET_RE, "");
    }
    const { name, comment } = splitNameAndComment(rest);
    if (!name) return null;
    return {
      rawName: name,
      comment,
      prefixLen: indent.length,
      labelCol: indent.length,
      hasConnector: false,
      isWindowsDirConnector: false,
    };
  }

  const { name, comment } = splitNameAndComment(line);
  if (!name) return null;
  return {
    rawName: name,
    comment,
    prefixLen: 0,
    labelCol: 0,
    hasConnector: false,
    isWindowsDirConnector: false,
  };
}

function finalizeNodes(
  nodes: FileTreeNode[],
  stats: { folders: number; files: number },
): void {
  for (const node of nodes) {
    if (node.children.length > 0) {
      node.kind = "folder";
      finalizeNodes(node.children, stats);
    }
    if (node.kind === "folder") {
      stats.folders += 1;
    } else {
      stats.files += 1;
    }
  }
}

/**
 * Parses a directory tree string into a nested `FileTreeNode[]` hierarchy.
 * Returns `null` when no valid nodes can be parsed or when indentation-only
 * input is disallowed.
 */
export function parseFileTree(
  rawText: string,
  options: ParseFileTreeOptions = {},
): FileTreeParseResult | null {
  if (!rawText || !rawText.trim()) return null;

  const { lines, hasUnicode, hasAscii, connectorCount } = preprocessLines(rawText);
  if (lines.length === 0) return null;

  const indentOnly = connectorCount === 0;
  if (indentOnly && !options.allowIndentOnly) {
    return null;
  }

  const detectedStyle: FileTreeStyle = hasUnicode
    ? "unicode"
    : hasAscii
      ? "ascii"
      : "indent";

  const roots: FileTreeNode[] = [];
  const stack: Array<{
    labelCol: number;
    prefixLen: number;
    hasConnector: boolean;
    node: FileTreeNode;
  }> = [];

  for (const line of lines) {
    const entry = parseEntry(line, indentOnly);
    if (!entry) continue;

    const hasTrailingSlash = /[/\\]$/.test(entry.rawName);
    const isRootFolder = ROOT_FOLDER_RE.test(entry.rawName);
    const displayName =
      hasTrailingSlash && !isRootFolder && entry.rawName.length > 1
        ? entry.rawName.replace(/[/\\]+$/, "")
        : entry.rawName;

    const node: FileTreeNode = {
      name: displayName,
      kind:
        hasTrailingSlash || isRootFolder || entry.isWindowsDirConnector
          ? "folder"
          : "file",
      ...(entry.comment ? { comment: entry.comment } : {}),
      children: [],
    };

    // Pop ancestors that are at the same or deeper level than this entry.
    // For two connector lines with identical prefix length (e.g. mixed `├─` vs `├──`),
    // treat them as siblings even if their connector widths differ by 1 char.
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const sameConnectorLevel =
        entry.hasConnector &&
        top.hasConnector &&
        entry.prefixLen === top.prefixLen;
      if (sameConnectorLevel || top.labelCol >= entry.labelCol) {
        stack.pop();
      } else {
        break;
      }
    }

    if (stack.length === 0) {
      roots.push(node);
    } else {
      stack[stack.length - 1].node.children.push(node);
    }

    stack.push({
      labelCol: entry.labelCol,
      prefixLen: entry.prefixLen,
      hasConnector: entry.hasConnector,
      node,
    });
  }

  if (roots.length === 0) return null;

  const stats = { folders: 0, files: 0 };
  finalizeNodes(roots, stats);

  return {
    nodes: roots,
    detectedStyle,
    stats,
  };
}
