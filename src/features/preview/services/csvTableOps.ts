/**
 * Pure, immutable table mutation helpers for CSV/TSV datasets.
 */

export type DelimiterLabel = "CSV" | "TSV" | "SSV" | "DSV";

export function getDelimiterLabel(delimiter: string): DelimiterLabel {
  switch (delimiter) {
    case "\t":
      return "TSV";
    case ";":
      return "SSV";
    case "|":
      return "DSV";
    default:
      return "CSV";
  }
}

export function updateCsvCell(
  rows: Record<string, string>[],
  rowIndex: number,
  column: string,
  newValue: string,
): Record<string, string>[] {
  return rows.map((row, idx) =>
    idx === rowIndex ? { ...row, [column]: newValue } : row,
  );
}

export function renameCsvColumn(
  columns: string[],
  rows: Record<string, string>[],
  oldColumn: string,
  newColumn: string,
): { columns: string[]; rows: Record<string, string>[] } {
  const trimmed = newColumn.trim();
  if (!trimmed || trimmed === oldColumn || columns.includes(trimmed)) {
    return { columns, rows };
  }

  const nextColumns = columns.map((c) => (c === oldColumn ? trimmed : c));
  const nextRows = rows.map((row) => {
    const updated: Record<string, string> = {};
    for (const col of columns) {
      if (col === oldColumn) {
        updated[trimmed] = row[oldColumn] ?? "";
      } else {
        updated[col] = row[col] ?? "";
      }
    }
    return updated;
  });

  return { columns: nextColumns, rows: nextRows };
}

export function deleteCsvRow(
  rows: Record<string, string>[],
  rowIndex: number,
): Record<string, string>[] {
  return rows.filter((_, idx) => idx !== rowIndex);
}

export function deleteCsvColumn(
  columns: string[],
  rows: Record<string, string>[],
  column: string,
): { columns: string[]; rows: Record<string, string>[] } {
  const nextColumns = columns.filter((c) => c !== column);
  const nextRows = rows.map((row) => {
    const updated = { ...row };
    delete updated[column];
    return updated;
  });
  return { columns: nextColumns, rows: nextRows };
}

export function moveCsvColumn(
  columns: string[],
  column: string,
  direction: "left" | "right",
): string[] {
  const idx = columns.indexOf(column);
  if (idx === -1) return columns;
  if (direction === "left" && idx === 0) return columns;
  if (direction === "right" && idx === columns.length - 1) return columns;

  const targetIdx = direction === "left" ? idx - 1 : idx + 1;
  const nextColumns = [...columns];
  const [removed] = nextColumns.splice(idx, 1);
  nextColumns.splice(targetIdx, 0, removed);
  return nextColumns;
}
