import React from "react";
import { ChevronLeft, ChevronRight, Rows3 } from "lucide-react";
import type { CsvMergeConfig } from "../../types/csvDecoration.types";

interface DataTablePaginationProps {
  totalRows: number;
  columnCount: number;
  canMerge: boolean;
  effectiveMergedView: boolean;
  mergeConfig?: CsvMergeConfig;
  pageSize: number;
  currentPage: number;
  totalPages: number;
  isAllPages: boolean;
  onToggleMergedView: () => void;
  onChangePageSize: (size: number) => void;
  onChangePage: (page: number) => void;
}

export const DataTablePagination: React.FC<DataTablePaginationProps> = ({
  totalRows,
  columnCount,
  canMerge,
  effectiveMergedView,
  mergeConfig,
  pageSize,
  currentPage,
  totalPages,
  isAllPages,
  onToggleMergedView,
  onChangePageSize,
  onChangePage,
}) => (
  <div
    data-no-print="true"
    className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-t border-[var(--border-color)] bg-[var(--bg-surface)] shrink-0 select-none text-xs text-[var(--text-muted)]"
  >
    <div className="flex items-center gap-2">
      <span>
        Total <strong>{totalRows}</strong> {totalRows === 1 ? "row" : "rows"}
        {columnCount > 0 && ` • ${columnCount} columns`}
      </span>

      {canMerge && (
        <>
          <div className="h-3 w-[1px] bg-[var(--border-color)]" />
          <button
            type="button"
            onClick={onToggleMergedView}
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[0.6875rem] font-semibold transition cursor-pointer ${
              effectiveMergedView
                ? "bg-[var(--accent-blue)] text-[var(--text-on-accent)] shadow-xs"
                : "text-[var(--accent-blue)] hover:bg-[var(--accent-blue)]/15 border border-[var(--accent-blue)]/30"
            }`}
            title={
              effectiveMergedView
                ? "Exit Merged View (switch back to editable table)"
                : `Render Merged View (Read-only, ${mergeConfig?.mode === "empty" ? "If Empty" : `By ID: ${mergeConfig?.idColumn}`})`
            }
          >
            <Rows3 className="w-3.5 h-3.5" />
            <span>
              {effectiveMergedView ? "Merged View: ON" : "Render Merged"}
            </span>
          </button>
        </>
      )}

      <div className="h-3 w-[1px] bg-[var(--border-color)] hidden sm:block" />

      <div className="flex items-center gap-1.5">
        <span className="hidden sm:inline text-[0.6875rem]">Show:</span>
        <select
          value={pageSize}
          onChange={(e) => onChangePageSize(Number(e.target.value))}
          className="px-1.5 py-0.5 rounded bg-[var(--bg-app)] border border-[var(--border-color)] text-[0.6875rem] text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]"
        >
          <option value={25}>25</option>
          <option value={50}>50</option>
          <option value={100}>100</option>
          <option value={250}>250</option>
          <option value={-1}>All</option>
        </select>
      </div>
    </div>

    {!isAllPages && totalPages > 1 && (
      <div className="flex items-center gap-1">
        <span className="text-[0.6875rem] mr-1">
          Page {currentPage} of {totalPages}
        </span>

        <button
          disabled={currentPage <= 1}
          onClick={() => onChangePage(Math.max(1, currentPage - 1))}
          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-30 disabled:pointer-events-none transition-colors"
          title="Previous Page"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <button
          disabled={currentPage >= totalPages}
          onClick={() => onChangePage(Math.min(totalPages, currentPage + 1))}
          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-30 disabled:pointer-events-none transition-colors"
          title="Next Page"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    )}
  </div>
);
