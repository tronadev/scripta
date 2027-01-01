import { useCallback, useEffect, useMemo, useRef } from "react";
import { usePreviewSessionStore } from "../store/previewSessionStore";
import {
  DEFAULT_SORT_STATE,
  filterAndSortTableRows,
  type IndexedRow,
  type SortDirection,
  type SortState,
} from "../services/tableDataOps";

export type { IndexedRow, SortDirection, SortState };

interface UseDataTableStateOptions {
  tabId: string;
  columns: string[];
  rows: Record<string, unknown>[];
  searchQuery: string;
  defaultPageSize?: number;
  defaultShowRowNumbers?: boolean;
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

  const sortState: SortState = rawSession?.sortState ?? DEFAULT_SORT_STATE;
  const currentPage = rawSession?.currentPage ?? 1;
  const pageSize = rawSession?.pageSize ?? defaultPageSize;
  const showRowNumbers = rawSession?.showRowNumbers ?? defaultShowRowNumbers;

  const setSortState = useCallback(
    (updater: SortState | ((prev: SortState) => SortState)) => {
      const prev =
        usePreviewSessionStore.getState().sessions[tabId]?.sortState ??
        DEFAULT_SORT_STATE;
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
        return DEFAULT_SORT_STATE;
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

  const sortedRows = useMemo<IndexedRow[]>(
    () => filterAndSortTableRows(rows, columns, searchQuery, sortState),
    [rows, columns, searchQuery, sortState],
  );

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
