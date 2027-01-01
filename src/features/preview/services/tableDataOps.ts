export type SortDirection = "asc" | "desc" | null;

export interface SortState {
  column: string | null;
  direction: SortDirection;
}

export interface IndexedRow {
  row: Record<string, unknown>;
  originalIndex: number;
}

export const DEFAULT_SORT_STATE: SortState = { column: null, direction: null };

function isEmptySortValue(value: unknown): boolean {
  return value === null || value === undefined || value === "";
}

function toComparableString(value: unknown): string {
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

/**
 * Indexes, filters (case-insensitive substring across visible columns),
 * and sorts table rows while preserving original 0-based indices.
 * Shared by both live DataTable UI and full-dataset print output.
 */
export function filterAndSortTableRows(
  rows: Record<string, unknown>[],
  columns: string[],
  searchQuery: string,
  sortState: SortState,
): IndexedRow[] {
  const indexedRows: IndexedRow[] = rows.map((row, originalIndex) => ({
    row,
    originalIndex,
  }));

  const query = searchQuery.trim().toLowerCase();
  const filteredRows = query
    ? indexedRows.filter(({ row }) =>
        columns.some((col) => {
          const val = row[col];
          if (val === null || val === undefined) return false;
          return toComparableString(val).toLowerCase().includes(query);
        }),
      )
    : indexedRows;

  const { column, direction } = sortState;
  if (!column || !direction) return filteredRows;

  return [...filteredRows].sort((a, b) => {
    const valA = a.row[column];
    const valB = b.row[column];

    if (valA === valB) return 0;
    const aEmpty = isEmptySortValue(valA);
    const bEmpty = isEmptySortValue(valB);
    if (aEmpty && bEmpty) return 0;
    if (aEmpty) return 1;
    if (bEmpty) return -1;

    if (typeof valA !== "boolean" && typeof valB !== "boolean") {
      const numA = Number(valA);
      const numB = Number(valB);
      if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
        return direction === "asc" ? numA - numB : numB - numA;
      }
    }

    const strA = toComparableString(valA);
    const strB = toComparableString(valB);
    return direction === "asc"
      ? strA.localeCompare(strB, undefined, { numeric: true })
      : strB.localeCompare(strA, undefined, { numeric: true });
  });
}
