/**
 * Lightweight RFC-4180 single-line CSV/TSV tokenizer for CodeMirror 6
 * highlighting, column-mismatch detection, and cursor column tooltips.
 */

export interface CsvFieldToken {
  index: number;
  from: number;
  to: number;
  value: string;
  isQuoted: boolean;
}

export interface CsvLineTokens {
  fields: CsvFieldToken[];
  delimiters: number[];
  hasUnclosedQuote: boolean;
  columnCount: number;
}

/**
 * Tokenizes one line of delimited text into field spans and delimiter offsets.
 * Preserves character indices relative to the start of `lineText`.
 */
export function tokenizeCsvLine(
  lineText: string,
  delimiter: string,
): CsvLineTokens {
  const fields: CsvFieldToken[] = [];
  const delimiters: number[] = [];

  let fieldStart = 0;
  let value = "";
  let inQuotes = false;
  let isQuoted = false;
  let fieldIndex = 0;

  for (let i = 0; i < lineText.length; i++) {
    const ch = lineText[i];
    const next = lineText[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          value += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        value += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
      isQuoted = true;
    } else if (ch === delimiter) {
      fields.push({
        index: fieldIndex++,
        from: fieldStart,
        to: i,
        value,
        isQuoted,
      });
      delimiters.push(i);
      fieldStart = i + 1;
      value = "";
      isQuoted = false;
    } else {
      value += ch;
    }
  }

  fields.push({
    index: fieldIndex,
    from: fieldStart,
    to: lineText.length,
    value,
    isQuoted,
  });

  return {
    fields,
    delimiters,
    hasUnclosedQuote: inQuotes,
    columnCount: fields.length,
  };
}

/**
 * Finds the 0-based column index containing `offset` (character position in line).
 */
export function getColumnAtOffset(
  tokens: CsvLineTokens,
  offset: number,
): CsvFieldToken | null {
  if (tokens.fields.length === 0) return null;
  for (const field of tokens.fields) {
    if (offset <= field.to) {
      return field;
    }
  }
  return tokens.fields[tokens.fields.length - 1];
}

/**
 * Extracts normalized header names from the first line of a CSV document.
 */
export function parseCsvHeaderNames(
  headerLine: string,
  delimiter: string,
): string[] {
  const { fields } = tokenizeCsvLine(headerLine, delimiter);
  return fields.map((f, idx) => f.value.trim() || `Column ${idx + 1}`);
}
