import type { BookmarkItem } from "./bookmarkExtension";

export interface GoToPositionInfo {
  line: number;
  col: number;
  maxLines: number;
  offset: number;
  maxOffset: number;
}

/**
 * Minimal navigation port required by GoToModal (ISP/DIP).
 * Avoids coupling the modal to the full `useEditorCommands` surface.
 */
export interface GoToNavigator {
  getCurrentPosition: () => GoToPositionInfo;
  getBookmarks: () => BookmarkItem[];
  goToLine: (lineNum: number, col?: number) => void;
  goToOffset: (offset: number) => void;
  jumpToBookmark: (line: number) => void;
}

export interface ParsedLineTarget {
  line: number;
  col: number;
}

/**
 * Parses a line target in `"line"` or `"line:col"` format and validates bounds.
 */
export function parseLineTarget(
  raw: string,
  maxLines: number,
): ParsedLineTarget | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const parts = trimmed.split(":");
  if (parts.length > 2) return null;

  const [lineStr, colStr] = parts;
  if (!/^\d+$/.test(lineStr)) return null;
  const line = Number.parseInt(lineStr, 10);
  if (line < 1 || line > maxLines) return null;

  if (colStr !== undefined) {
    if (!/^\d+$/.test(colStr)) return null;
    const col = Number.parseInt(colStr, 10);
    if (col < 1) return null;
    return { line, col };
  }

  return { line, col: 1 };
}

/**
 * Parses a 0-indexed character offset and validates it stays within `[0, maxOffset]`.
 */
export function parseOffsetTarget(
  raw: string,
  maxOffset: number,
): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const offset = Number.parseInt(trimmed, 10);
  if (offset < 0 || offset > maxOffset) return null;
  return offset;
}

/**
 * Steps the line portion of a `"line"` or `"line:col"` input while preserving
 * any explicit `:col` suffix and clamping the line within `[1, maxLines]`.
 */
export function stepLineTarget(
  raw: string,
  delta: number,
  maxLines: number,
): string {
  const safeMax = Math.max(1, maxLines);
  const trimmed = raw.trim();
  const [lineStr, colStr] = trimmed.split(":");
  const baseLine = /^\d+$/.test(lineStr) ? Number.parseInt(lineStr, 10) : 1;
  const nextLine = Math.max(1, Math.min(safeMax, baseLine + delta));
  return colStr !== undefined && /^\d+$/.test(colStr)
    ? `${nextLine}:${colStr}`
    : String(nextLine);
}
