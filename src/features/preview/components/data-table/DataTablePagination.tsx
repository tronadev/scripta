import React from "react";
import { ChevronLeft, ChevronRight, Hash } from "lucide-react";
import { TABLE_PAGE_SIZE_OPTIONS } from "../../../../core/types/file.types";

interface DataTablePaginationProps {
  totalRows: number;
  unfilteredTotalRows: number;
  isFiltered: boolean;
  columnCount: number;
  pageSize: number;
  showRowNumbers: boolean;
  currentPage: number;
  totalPages: number;
  isAllPages: boolean;
  onChangePageSize: (size: number) => void;
  onToggleRowNumbers: () => void;
  onChangePage: (page: number) => void;
}

export const DataTablePagination: React.FC<DataTablePaginationProps> = ({
  totalRows,
  unfilteredTotalRows,
  isFiltered,
  columnCount,
  pageSize,
  showRowNumbers,
  currentPage,
  totalPages,
  isAllPages,
  onChangePageSize,
  onToggleRowNumbers,
  onChangePage,
}) => (
  <div
    data-no-print="true"
    className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-t border-[var(--border-color)] bg-[var(--bg-surface)] shrink-0 select-none text-xs text-[var(--text-muted)]"
  >
    <div className="flex items-center gap-2">
      <span>
        {isFiltered ? (
          <>
            Showing <strong>{totalRows}</strong> of{" "}
            <strong>{unfilteredTotalRows}</strong>{" "}
            {unfilteredTotalRows === 1 ? "row" : "rows"}
          </>
        ) : (
          <>
            Total <strong>{totalRows}</strong>{" "}
            {totalRows === 1 ? "row" : "rows"}
          </>
        )}
        {columnCount > 0 && ` • ${columnCount} columns`}
      </span>

      <div className="h-3 w-[1px] bg-[var(--border-color)] hidden sm:block" />

      <div className="flex items-center gap-1.5">
        <span className="hidden sm:inline text-[0.6875rem]">Show:</span>
        <select
          value={pageSize}
          onChange={(e) => onChangePageSize(Number(e.target.value))}
          className="px-1.5 py-0.5 rounded bg-[var(--bg-app)] border border-[var(--border-color)] text-[0.6875rem] text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]"
        >
          {TABLE_PAGE_SIZE_OPTIONS.map((size) => (
            <option key={size} value={size}>
              {size === -1 ? "All" : size}
            </option>
          ))}
        </select>
      </div>

      <div className="h-3 w-[1px] bg-[var(--border-color)] hidden sm:block" />

      <button
        type="button"
        aria-pressed={showRowNumbers}
        onClick={onToggleRowNumbers}
        className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.6875rem] border transition-colors cursor-pointer ${
          showRowNumbers
            ? "bg-[var(--accent)]/15 border-[var(--accent)]/40 text-[var(--accent)] font-medium"
            : "bg-transparent border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)]"
        }`}
        title={showRowNumbers ? "Hide row numbers (#)" : "Show row numbers (#)"}
      >
        <Hash className="w-3 h-3" />
        <span className="hidden sm:inline">Row #</span>
      </button>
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
