export type DiffLineKind = "context" | "add" | "remove";

export interface DiffLine {
  kind: DiffLineKind;
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

export interface DiffHunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

export interface LineDiffResult {
  tooLarge: boolean;
  hunks: DiffHunk[];
  addedCount: number;
  removedCount: number;
}

/** Max cells allowed in the LCS DP matrix after trimming common prefix/suffix. */
export const MAX_DIFF_MATRIX_CELLS = 2_500_000;
const DEFAULT_CONTEXT_LINES = 3;

function normalizeLines(text: string): string[] {
  if (text.length === 0) return [];
  return text.split(/\r?\n/);
}

/**
 * Computes a zero-dependency unified line diff (LCS with prefix/suffix trimming)
 * normalized across CRLF/LF line endings. Falls back cleanly with `tooLarge: true`
 * when the changed core exceeds `MAX_DIFF_MATRIX_CELLS`.
 */
export function computeLineDiff(
  oldText: string,
  newText: string,
  contextLines = DEFAULT_CONTEXT_LINES,
): LineDiffResult {
  const oldLines = normalizeLines(oldText);
  const newLines = normalizeLines(newText);

  let prefix = 0;
  const maxPrefix = Math.min(oldLines.length, newLines.length);
  while (prefix < maxPrefix && oldLines[prefix] === newLines[prefix]) {
    prefix++;
  }

  let suffix = 0;
  const maxSuffix = Math.min(oldLines.length - prefix, newLines.length - prefix);
  while (
    suffix < maxSuffix &&
    oldLines[oldLines.length - 1 - suffix] ===
      newLines[newLines.length - 1 - suffix]
  ) {
    suffix++;
  }

  const midOldLen = oldLines.length - prefix - suffix;
  const midNewLen = newLines.length - prefix - suffix;

  if (midOldLen === 0 && midNewLen === 0) {
    return { tooLarge: false, hunks: [], addedCount: 0, removedCount: 0 };
  }

  if (midOldLen * midNewLen > MAX_DIFF_MATRIX_CELLS) {
    return { tooLarge: true, hunks: [], addedCount: 0, removedCount: 0 };
  }

  // Build full diff line sequence across trimmed prefix + LCS core + suffix
  const allLines: DiffLine[] = [];

  for (let i = 0; i < prefix; i++) {
    allLines.push({
      kind: "context",
      content: oldLines[i],
      oldLineNumber: i + 1,
      newLineNumber: i + 1,
    });
  }

  const cols = midNewLen + 1;
  const dp = new Int32Array((midOldLen + 1) * cols);

  for (let i = midOldLen - 1; i >= 0; i--) {
    const oldLine = oldLines[prefix + i];
    const rowOffset = i * cols;
    const nextRowOffset = (i + 1) * cols;
    for (let j = midNewLen - 1; j >= 0; j--) {
      if (oldLine === newLines[prefix + j]) {
        dp[rowOffset + j] = dp[nextRowOffset + j + 1] + 1;
      } else {
        const down = dp[nextRowOffset + j];
        const right = dp[rowOffset + j + 1];
        dp[rowOffset + j] = down >= right ? down : right;
      }
    }
  }

  let i = 0;
  let j = 0;
  let addedCount = 0;
  let removedCount = 0;

  while (i < midOldLen && j < midNewLen) {
    if (oldLines[prefix + i] === newLines[prefix + j]) {
      allLines.push({
        kind: "context",
        content: oldLines[prefix + i],
        oldLineNumber: prefix + i + 1,
        newLineNumber: prefix + j + 1,
      });
      i++;
      j++;
    } else if (dp[(i + 1) * cols + j] >= dp[i * cols + j + 1]) {
      allLines.push({
        kind: "remove",
        content: oldLines[prefix + i],
        oldLineNumber: prefix + i + 1,
      });
      removedCount++;
      i++;
    } else {
      allLines.push({
        kind: "add",
        content: newLines[prefix + j],
        newLineNumber: prefix + j + 1,
      });
      addedCount++;
      j++;
    }
  }

  while (i < midOldLen) {
    allLines.push({
      kind: "remove",
      content: oldLines[prefix + i],
      oldLineNumber: prefix + i + 1,
    });
    removedCount++;
    i++;
  }

  while (j < midNewLen) {
    allLines.push({
      kind: "add",
      content: newLines[prefix + j],
      newLineNumber: prefix + j + 1,
    });
    addedCount++;
    j++;
  }

  for (let k = 0; k < suffix; k++) {
    const oldIdx = oldLines.length - suffix + k;
    const newIdx = newLines.length - suffix + k;
    allLines.push({
      kind: "context",
      content: oldLines[oldIdx],
      oldLineNumber: oldIdx + 1,
      newLineNumber: newIdx + 1,
    });
  }

  const hunks = groupIntoHunks(allLines, Math.max(0, contextLines));
  return { tooLarge: false, hunks, addedCount, removedCount };
}

function groupIntoHunks(allLines: DiffLine[], contextLines: number): DiffHunk[] {
  const changeIndices: number[] = [];
  for (let i = 0; i < allLines.length; i++) {
    if (allLines[i].kind !== "context") {
      changeIndices.push(i);
    }
  }
  if (changeIndices.length === 0) return [];

  const ranges: Array<{ start: number; end: number }> = [];
  let rangeStart = Math.max(0, changeIndices[0] - contextLines);
  let rangeEnd = Math.min(allLines.length - 1, changeIndices[0] + contextLines);

  for (let c = 1; c < changeIndices.length; c++) {
    const nextStart = Math.max(0, changeIndices[c] - contextLines);
    const nextEnd = Math.min(allLines.length - 1, changeIndices[c] + contextLines);
    if (nextStart <= rangeEnd + 1) {
      rangeEnd = nextEnd;
    } else {
      ranges.push({ start: rangeStart, end: rangeEnd });
      rangeStart = nextStart;
      rangeEnd = nextEnd;
    }
  }
  ranges.push({ start: rangeStart, end: rangeEnd });

  return ranges.map(({ start, end }) => {
    const lines = allLines.slice(start, end + 1);
    const firstOld = lines.find((l) => l.oldLineNumber !== undefined)?.oldLineNumber ?? 0;
    const firstNew = lines.find((l) => l.newLineNumber !== undefined)?.newLineNumber ?? 0;
    const oldLines = lines.filter((l) => l.kind !== "add").length;
    const newLines = lines.filter((l) => l.kind !== "remove").length;
    return {
      oldStart: firstOld,
      oldLines,
      newStart: firstNew,
      newLines,
      lines,
    };
  });
}
