/**
 * Domain-neutral utilities for classifying tabular cell values and
 * computing case-insensitive search highlight segments.
 */

export type CellValueKind =
  | "empty"
  | "nullish"
  | "boolean"
  | "number"
  | "primitive"
  | "shallow-array"
  | "shallow-object"
  | "complex";

export interface AnalyzedCellValue {
  kind: CellValueKind;
  raw: unknown;
  displayText?: string;
  boolValue?: boolean;
  items?: unknown[];
  entries?: [string, unknown][];
}

export interface AnalyzeCellOptions {
  /**
   * When true, string values that represent booleans, numbers, empty
   * whitespace, or nullish placeholders (null / N/A / NaN) are classified
   * semantically for view-only highlighting (useful for CSV).
   */
  inferStringTypes?: boolean;
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

const NUMERIC_STRING_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
const LEADING_ZERO_CODE_RE = /^[+-]?0\d+$/;
const NULLISH_TOKENS = new Set(["null", "n/a", "nan"]);

/**
 * Classifies and formats a cell value for table rendering.
 * Preserves the original string representation for inferred numbers so
 * formatting such as "91.0" is never lost.
 */
export function analyzeCellValue(
  value: unknown,
  options: AnalyzeCellOptions = {},
): AnalyzedCellValue {
  const { inferStringTypes = false } = options;

  if (value === null || value === undefined || value === "") {
    return { kind: "empty", raw: value };
  }

  if (typeof value === "boolean") {
    return {
      kind: "boolean",
      raw: value,
      boolValue: value,
      displayText: value ? "true" : "false",
    };
  }

  if (typeof value === "number") {
    return {
      kind: "number",
      raw: value,
      displayText: String(value),
    };
  }

  if (typeof value === "string") {
    if (inferStringTypes) {
      const trimmed = value.trim();
      if (trimmed === "") {
        return { kind: "empty", raw: value };
      }

      const lower = trimmed.toLowerCase();
      if (NULLISH_TOKENS.has(lower)) {
        return {
          kind: "nullish",
          raw: value,
          displayText: trimmed,
        };
      }

      if (lower === "true" || lower === "false") {
        const boolValue = lower === "true";
        return {
          kind: "boolean",
          raw: value,
          boolValue,
          displayText: trimmed,
        };
      }

      if (
        NUMERIC_STRING_RE.test(trimmed) &&
        !LEADING_ZERO_CODE_RE.test(trimmed)
      ) {
        return {
          kind: "number",
          raw: value,
          displayText: trimmed,
        };
      }
    }

    return {
      kind: "primitive",
      raw: value,
      displayText: value,
    };
  }

  if (typeof value !== "object") {
    return {
      kind: "primitive",
      raw: value,
      displayText: String(value),
    };
  }

  if (Array.isArray(value)) {
    if (value.length <= 4) {
      return {
        kind: "shallow-array",
        raw: value,
        items: value,
      };
    }
    return {
      kind: "complex",
      raw: value,
      displayText: `Array (${value.length} items)`,
    };
  }

  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length <= 4) {
    return {
      kind: "shallow-object",
      raw: value,
      entries,
    };
  }

  return {
    kind: "complex",
    raw: value,
    displayText: `Object (${entries.length} keys)`,
  };
}

/**
 * Splits text into plain and matched segments using literal,
 * case-insensitive matching (safe for arbitrary regex special characters).
 */
export function splitHighlightSegments(
  text: string,
  query: string,
): HighlightSegment[] {
  const trimmedQuery = query.trim();
  if (!trimmedQuery || !text) {
    return [{ text, match: false }];
  }

  const lowerText = text.toLowerCase();
  const lowerQuery = trimmedQuery.toLowerCase();
  const segments: HighlightSegment[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    const matchIdx = lowerText.indexOf(lowerQuery, cursor);
    if (matchIdx === -1) {
      segments.push({ text: text.slice(cursor), match: false });
      break;
    }
    if (matchIdx > cursor) {
      segments.push({ text: text.slice(cursor, matchIdx), match: false });
    }
    segments.push({
      text: text.slice(matchIdx, matchIdx + lowerQuery.length),
      match: true,
    });
    cursor = matchIdx + lowerQuery.length;
  }

  return segments;
}

/**
 * Identifies columns whose non-empty sample values are predominantly numeric
 * (>= 90%), suitable for right-aligned tabular rendering.
 */
export function getNumericColumns(
  columns: string[],
  rows: Record<string, unknown>[],
  inferStringTypes: boolean,
  sampleSize = 200,
): Set<string> {
  const numericCols = new Set<string>();
  const sampleCount = Math.min(rows.length, sampleSize);
  if (sampleCount === 0) return numericCols;

  for (const col of columns) {
    let nonEmpty = 0;
    let numeric = 0;
    for (let i = 0; i < sampleCount; i++) {
      const analyzed = analyzeCellValue(rows[i]?.[col], { inferStringTypes });
      if (analyzed.kind === "empty" || analyzed.kind === "nullish") continue;
      nonEmpty++;
      if (analyzed.kind === "number") numeric++;
    }
    if (nonEmpty > 0 && numeric / nonEmpty >= 0.9) {
      numericCols.add(col);
    }
  }

  return numericCols;
}

/**
 * Toggles a boolean value or string literal while preserving its casing
 * ("TRUE" -> "FALSE", "True" -> "False", "true" -> "false").
 */
export function toggleBooleanLiteral(raw: unknown): string {
  if (typeof raw === "boolean") {
    return raw ? "false" : "true";
  }

  const str = String(raw ?? "");
  const match = str.match(/^(\s*)(true|false)(\s*)$/i);
  if (!match) {
    return "false";
  }

  const [, leading, token, trailing] = match;
  const isTrue = token.toLowerCase() === "true";
  const next = isTrue ? "false" : "true";

  let formatted = next;
  if (token === token.toUpperCase()) {
    formatted = next.toUpperCase();
  } else if (token[0] === token[0].toUpperCase()) {
    formatted = next[0].toUpperCase() + next.slice(1);
  }

  return `${leading}${formatted}${trailing}`;
}
