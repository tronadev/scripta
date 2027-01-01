import type { JsonIndentOption } from "../../../core/types/file.types";
import type { TableCandidate } from "./jsonTableUtils";

export interface JsonDocumentStats {
  nodeCount: number;
  keyCount: number;
  maxDepth: number;
  rawBytes: number;
  minifiedBytes: number;
}

const textEncoder = new TextEncoder();

function measureUtf8Bytes(text: string): number {
  return textEncoder.encode(text).length;
}

function cloneJson<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}

/**
 * Detects indentation used in raw JSON text, returning "\t", a space count, or null.
 */
export function detectJsonIndent(raw: string): string | number | null {
  const match = raw.match(/\n([ \t]+)"/);
  if (!match) return null;
  const indent = match[1];
  if (indent.startsWith("\t")) return "\t";
  if (indent.length > 0 && indent.length <= 8) return indent.length;
  return null;
}

export function resolveJsonIndentValue(
  pref: JsonIndentOption = 2,
): string | number {
  return pref === "tab" ? "\t" : pref;
}

export function stringifyJson(
  data: unknown,
  indent: JsonIndentOption = 2,
): string {
  return JSON.stringify(data, null, resolveJsonIndentValue(indent));
}

/**
 * Smart type caster for edited JSON table cell values.
 * Guards leading-zero numeric strings (e.g. "00123", "0123456789") so codes/IDs stay strings.
 */
export function castJsonValue(val: string, smartCast = true): unknown {
  if (!smartCast) return val;

  const trimmed = val.trim();
  if (trimmed === "null") return null;
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;

  // Match strict JSON numbers without meaningful leading zeros (allow "0", "-0", "0.5", "-3.14e2")
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(trimmed)) {
    const parsedNum = Number(trimmed);
    if (Number.isFinite(parsedNum)) {
      return parsedNum;
    }
  }

  if (
    (trimmed.startsWith("[") && trimmed.endsWith("]")) ||
    (trimmed.startsWith("{") && trimmed.endsWith("}"))
  ) {
    try {
      return JSON.parse(trimmed);
    } catch {
      // Fallback to raw string when not valid JSON
    }
  }

  return val;
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return val !== null && typeof val === "object" && !Array.isArray(val);
}

function getTargetArray(
  cloned: unknown,
  candidate: TableCandidate,
): unknown[] | null {
  if (candidate.id === "root" && Array.isArray(cloned)) {
    return cloned;
  }
  if (isPlainRecord(cloned) && Array.isArray(cloned[candidate.id])) {
    return cloned[candidate.id] as unknown[];
  }
  return null;
}

function renameKeyPreservingOrder(
  record: Record<string, unknown>,
  oldKey: string,
  newKey: string,
): void {
  if (!Object.prototype.hasOwnProperty.call(record, oldKey)) return;
  const entries = Object.entries(record);
  for (const key of Object.keys(record)) {
    delete record[key];
  }
  for (const [k, v] of entries) {
    record[k === oldKey ? newKey : k] = v;
  }
}

function reorderKeysInRecord(
  record: Record<string, unknown>,
  reorderedCols: readonly string[],
): void {
  const newRow: Record<string, unknown> = {};
  for (const col of reorderedCols) {
    if (Object.prototype.hasOwnProperty.call(record, col)) {
      newRow[col] = record[col];
    }
  }
  for (const k of Object.keys(record)) {
    if (!Object.prototype.hasOwnProperty.call(newRow, k)) {
      newRow[k] = record[k];
    }
  }
  for (const k of Object.keys(record)) {
    delete record[k];
  }
  Object.assign(record, newRow);
}

function applyToCandidateRecords(
  cloned: unknown,
  candidate: TableCandidate,
  fn: (record: Record<string, unknown>) => void,
): void {
  if (candidate.id === "__dictionary__" && isPlainRecord(cloned)) {
    Object.values(cloned).forEach((v) => {
      if (isPlainRecord(v)) fn(v);
    });
    return;
  }
  const arr = getTargetArray(cloned, candidate);
  if (!arr) return;
  arr.forEach((item) => {
    if (isPlainRecord(item)) fn(item);
  });
}

function resolveRealArrayIndex(
  candidate: TableCandidate,
  rowIndex: number,
): number {
  return candidate.sourceIndices?.[rowIndex] ?? rowIndex;
}

function resolveDictionaryKey(
  candidate: TableCandidate,
  rowIndex: number,
): string | null {
  const fromKeys = candidate.sourceKeys?.[rowIndex];
  if (typeof fromKeys === "string") return fromKeys;
  const fromRow = candidate.rows[rowIndex]?._id;
  return typeof fromRow === "string" ? fromRow : null;
}

export function updateJsonTableCell(
  data: unknown,
  candidate: TableCandidate,
  rowIndex: number,
  column: string,
  newValue: string,
  smartCast = true,
): unknown | null {
  if (!data || typeof data !== "object") return null;
  try {
    const cloned = cloneJson(data);

    if (candidate.id === "__dictionary__" && isPlainRecord(cloned)) {
      const targetKey = resolveDictionaryKey(candidate, rowIndex);
      if (!targetKey || !Object.prototype.hasOwnProperty.call(cloned, targetKey)) {
        return null;
      }

      if (column === "_id") {
        const nextKey = newValue.trim();
        if (!nextKey || nextKey === targetKey) return null;
        if (Object.prototype.hasOwnProperty.call(cloned, nextKey)) {
          return null;
        }
        renameKeyPreservingOrder(cloned, targetKey, nextKey);
        return cloned;
      }

      const targetRecord = cloned[targetKey];
      if (!isPlainRecord(targetRecord)) return null;
      targetRecord[column] = castJsonValue(newValue, smartCast);
      return cloned;
    }

    const arr = getTargetArray(cloned, candidate);
    const realIdx = resolveRealArrayIndex(candidate, rowIndex);
    if (!arr || !isPlainRecord(arr[realIdx])) return null;
    (arr[realIdx] as Record<string, unknown>)[column] = castJsonValue(
      newValue,
      smartCast,
    );
    return cloned;
  } catch {
    return null;
  }
}

export function renameJsonTableColumn(
  data: unknown,
  candidate: TableCandidate,
  oldColumn: string,
  newColumn: string,
): unknown | null {
  const trimmed = newColumn.trim();
  if (!data || typeof data !== "object" || !trimmed || trimmed === oldColumn) {
    return null;
  }
  if (candidate.id === "__dictionary__" && oldColumn === "_id") {
    return null;
  }
  if (candidate.columns.includes(trimmed)) {
    return null;
  }

  try {
    const cloned = cloneJson(data);
    applyToCandidateRecords(cloned, candidate, (record) => {
      renameKeyPreservingOrder(record, oldColumn, trimmed);
    });
    return cloned;
  } catch {
    return null;
  }
}

export function deleteJsonTableRow(
  data: unknown,
  candidate: TableCandidate,
  rowIndex: number,
): unknown | null {
  if (!data || typeof data !== "object") return null;
  try {
    const cloned = cloneJson(data);

    if (candidate.id === "__dictionary__" && isPlainRecord(cloned)) {
      const targetKey = resolveDictionaryKey(candidate, rowIndex);
      if (!targetKey || !Object.prototype.hasOwnProperty.call(cloned, targetKey)) {
        return null;
      }
      delete cloned[targetKey];
      return cloned;
    }

    const arr = getTargetArray(cloned, candidate);
    const realIdx = resolveRealArrayIndex(candidate, rowIndex);
    if (!arr || realIdx < 0 || realIdx >= arr.length) return null;
    arr.splice(realIdx, 1);
    return cloned;
  } catch {
    return null;
  }
}

export function deleteJsonTableColumn(
  data: unknown,
  candidate: TableCandidate,
  column: string,
): unknown | null {
  if (!data || typeof data !== "object") return null;
  if (candidate.id === "__dictionary__" && column === "_id") {
    return null;
  }

  try {
    const cloned = cloneJson(data);
    applyToCandidateRecords(cloned, candidate, (record) => {
      delete record[column];
    });
    return cloned;
  } catch {
    return null;
  }
}

export function moveJsonTableColumn(
  data: unknown,
  candidate: TableCandidate,
  column: string,
  direction: "left" | "right",
): unknown | null {
  if (!data || typeof data !== "object") return null;
  const idx = candidate.columns.indexOf(column);
  if (idx === -1) return null;
  if (direction === "left" && idx === 0) return null;
  if (direction === "right" && idx === candidate.columns.length - 1) return null;

  const targetIdx = direction === "left" ? idx - 1 : idx + 1;
  const reorderedCols = [...candidate.columns];
  const [movedCol] = reorderedCols.splice(idx, 1);
  reorderedCols.splice(targetIdx, 0, movedCol);

  try {
    const cloned = cloneJson(data);
    applyToCandidateRecords(cloned, candidate, (record) => {
      reorderKeysInRecord(record, reorderedCols);
    });
    return cloned;
  } catch {
    return null;
  }
}

/**
 * Recursively sorts object keys while preserving array element order.
 */
export function sortJsonObjectKeys(
  value: unknown,
  direction: "asc" | "desc" = "asc",
): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sortJsonObjectKeys(item, direction));
  }
  if (isPlainRecord(value)) {
    const keys = Object.keys(value).sort((a, b) =>
      direction === "asc" ? a.localeCompare(b) : b.localeCompare(a),
    );
    const sorted: Record<string, unknown> = {};
    for (const k of keys) {
      sorted[k] = sortJsonObjectKeys(value[k], direction);
    }
    return sorted;
  }
  return value;
}

export function formatJsonContent(
  raw: string,
  indent: JsonIndentOption = 2,
): string | null {
  try {
    return stringifyJson(JSON.parse(raw), indent);
  } catch {
    return null;
  }
}

export function minifyJsonContent(raw: string): string | null {
  try {
    return JSON.stringify(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function sortJsonContentKeys(
  raw: string,
  indent: JsonIndentOption = 2,
  direction: "asc" | "desc" = "asc",
): string | null {
  try {
    const parsed = JSON.parse(raw);
    return stringifyJson(sortJsonObjectKeys(parsed, direction), indent);
  } catch {
    return null;
  }
}

export function computeJsonStats(
  data: unknown,
  raw: string,
): JsonDocumentStats {
  let nodeCount = 0;
  let keyCount = 0;
  let maxDepth = 0;

  const walk = (val: unknown, depth: number) => {
    nodeCount += 1;
    if (depth > maxDepth) maxDepth = depth;
    if (Array.isArray(val)) {
      for (const item of val) walk(item, depth + 1);
    } else if (isPlainRecord(val)) {
      const entries = Object.entries(val);
      keyCount += entries.length;
      for (const [, child] of entries) {
        walk(child, depth + 1);
      }
    }
  };

  if (raw.trim()) {
    walk(data, 0);
  }

  let minifiedBytes = 0;
  try {
    minifiedBytes = measureUtf8Bytes(JSON.stringify(data));
  } catch {
    minifiedBytes = 0;
  }

  return {
    nodeCount,
    keyCount,
    maxDepth,
    rawBytes: measureUtf8Bytes(raw),
    minifiedBytes,
  };
}
