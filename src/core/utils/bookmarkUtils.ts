export interface BookmarkItem {
  line: number;
  text: string;
  pos: number;
}

/**
 * Minimal bookmark port required by bookmark menus/controls (ISP/DIP).
 * Avoids coupling UI components to the full `useEditorCommands` surface.
 */
export interface BookmarkController {
  toggleBookmark: (line?: number) => void;
  nextBookmark: () => boolean | void;
  prevBookmark: () => boolean | void;
  clearBookmarks: () => void;
  jumpToBookmark: (line: number) => void;
  getBookmarks: () => BookmarkItem[];
}

/**
 * Normalize a list of 1-based line numbers: keep positive integers, deduplicate,
 * and sort ascending.
 */
export function normalizeBookmarkLines(
  lineNumbers: readonly number[] | undefined,
): number[] {
  if (!lineNumbers || lineNumbers.length === 0) return [];
  const unique = new Set<number>();
  for (const n of lineNumbers) {
    if (Number.isInteger(n) && n >= 1) {
      unique.add(n);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

/**
 * Shallow equality check for normalized bookmark line arrays.
 */
export function areBookmarkArraysEqual(
  a: readonly number[] | undefined,
  b: readonly number[],
): boolean {
  const lenA = a?.length ?? 0;
  if (lenA !== b.length) return false;
  if (!a) return true;
  for (let i = 0; i < lenA; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Format a raw document line into display text for bookmark lists.
 */
export function formatBookmarkLineText(rawLine: string): string {
  const trimmed = rawLine.trim();
  return trimmed || "(empty line)";
}

/**
 * Derive BookmarkItem list from plain text content + stored line numbers.
 * Used as a fallback when no CodeMirror EditorView is mounted (e.g. preview-only mode).
 */
export function getBookmarksFromContent(
  content: string,
  lineNumbers: readonly number[] | undefined,
): BookmarkItem[] {
  const normalized = normalizeBookmarkLines(lineNumbers);
  if (normalized.length === 0) return [];

  const lines = content.split(/\r?\n/);
  const lineOffsets: number[] = new Array<number>(lines.length);
  let offset = 0;
  for (let i = 0; i < lines.length; i++) {
    lineOffsets[i] = offset;
    offset += lines[i].length + 1;
  }

  const results: BookmarkItem[] = [];
  for (const lineNum of normalized) {
    if (lineNum < 1 || lineNum > lines.length) continue;
    results.push({
      line: lineNum,
      text: formatBookmarkLineText(lines[lineNum - 1]),
      pos: lineOffsets[lineNum - 1],
    });
  }
  return results;
}
