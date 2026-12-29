import { useCallback, useEffect, useMemo, useRef } from "react";
import { usePreviewSessionStore } from "../store/previewSessionStore";

export type SortDirection = "asc" | "desc" | null;

export interface SortState {
  column: string | null;
  direction: SortDirection;
}

export interface IndexedRow {
  row: Record<string, unknown>;
  originalIndex: number;
}

interface UseDataTableStateOptions {
  tabId: string;
  columns: string[];
  rows: Record<string, unknown>[];
  searchQuery: string;
  defaultPageSize?: number;
  defaultShowRowNumbers?: boolean;
}

const DEFAULT_SORT: SortState = { column: null, direction: null };

function isEmptySortValue(value: unknown): boolean {
  return value === null || value === undefined || value === "";
}

function toComparableString(value: unknown): string {
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

/**
 * Manages per-tab DataTable session state (sort, pagination, page size)
 * alongside indexed filtering and sorting without O(n^2) row lookups.
 */
export function useDataTableState({
  tabId,
  columns,
  rows,
  searchQuery,
  defaultPageSize = 50,
  defaultShowRowNumbers = true,
}: UseDataTableStateOptions) {
  const updateSession = usePreviewSessionStore((s) => s.updateSession);
  const rawSession = usePreviewSessionStore((s) => s.sessions[tabId]);

  const sortState: SortState = rawSession?.sortState ?? DEFAULT_SORT;
  const currentPage = rawSession?.currentPage ?? 1;
  const pageSize = rawSession?.pageSize ?? defaultPageSize;
  const showRowNumbers = rawSession?.showRowNumbers ?? defaultShowRowNumbers;

  const setSortState = useCallback(
    (updater: SortState | ((prev: SortState) => SortState)) => {
      const prev =
        usePreviewSessionStore.getState().sessions[tabId]?.sortState ??
        DEFAULT_SORT;
      const next = typeof updater === "function" ? updater(prev) : updater;
      updateSession(tabId, { sortState: next });
    },
    [tabId, updateSession],
  );

  const setCurrentPage = useCallback(
    (page: number) => updateSession(tabId, { currentPage: page }),
    [tabId, updateSession],
  );

  const setPageSize = useCallback(
    (size: number) => updateSession(tabId, { pageSize: size, currentPage: 1 }),
    [tabId, updateSession],
  );

  const toggleRowNumbers = useCallback(() => {
    const prev =
      usePreviewSessionStore.getState().sessions[tabId]?.showRowNumbers ??
      defaultShowRowNumbers;
    updateSession(tabId, { showRowNumbers: !prev });
  }, [tabId, defaultShowRowNumbers, updateSession]);

  const handleSort = useCallback(
    (column: string) => {
      setSortState((prev) => {
        if (prev.column !== column) {
          return { column, direction: "asc" };
        }
        if (prev.direction === "asc") {
          return { column, direction: "desc" };
        }
        return DEFAULT_SORT;
      });
    },
    [setSortState],
  );

  // Reset to page 1 only when searchQuery actually changes within the same tab
  // (avoids wiping stored currentPage when switching back to a tab).
  const prevSearchRef = useRef<{ tabId: string; query: string }>({
    tabId,
    query: searchQuery,
  });

  useEffect(() => {
    const prev = prevSearchRef.current;
    if (prev.tabId === tabId && prev.query !== searchQuery) {
      updateSession(tabId, { currentPage: 1 });
    }
    prevSearchRef.current = { tabId, query: searchQuery };
  }, [tabId, searchQuery, updateSession]);

  // Attach original 0-based row indices once (O(n)) so cell edits / deletes are O(1).
  const indexedRows = useMemo<IndexedRow[]>(
    () => rows.map((row, originalIndex) => ({ row, originalIndex })),
    [rows],
  );

  const filteredRows = useMemo<IndexedRow[]>(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return indexedRows;

    return indexedRows.filter(({ row }) =>
      columns.some((col) => {
        const val = row[col];
        if (val === null || val === undefined) return false;
        return toComparableString(val).toLowerCase().includes(query);
      }),
    );
  }, [indexedRows, columns, searchQuery]);

  const sortedRows = useMemo<IndexedRow[]>(() => {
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
  }, [filteredRows, sortState]);

  const totalRows = sortedRows.length;
  const isAllPages = pageSize === -1;
  const totalPages = isAllPages
    ? 1
    : Math.max(1, Math.ceil(totalRows / pageSize));
  const effectivePage = isAllPages
    ? 1
    : Math.min(Math.max(1, currentPage), totalPages);

  const paginatedRows = useMemo<IndexedRow[]>(() => {
    if (isAllPages) return sortedRows;
    const start = (effectivePage - 1) * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [sortedRows, effectivePage, pageSize, isAllPages]);

  return {
    sortState,
    handleSort,
    currentPage: effectivePage,
    setCurrentPage,
    pageSize,
    setPageSize,
    showRowNumbers,
    toggleRowNumbers,
    totalRows,
    unfilteredTotalRows: rows.length,
    isFiltered: searchQuery.trim().length > 0,
    totalPages,
    isAllPages,
    paginatedRows,
  };
}
