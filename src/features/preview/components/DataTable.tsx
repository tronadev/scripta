import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Table as TableIcon,
  Search,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDataTableState } from "../hooks/useDataTableState";
import { getNumericColumns } from "../services/tableCellFormat";
import { DataTableCell } from "./data-table/DataTableCell";
import { DataTablePagination } from "./data-table/DataTablePagination";
import {
  DataTableContextMenu,
  type DataTableContextMenuState,
} from "./data-table/DataTableContextMenu";

export interface DataTableProps {
  /** Used to persist interactive state (sort, page, pageSize) across tab switches. */
  tabId?: string;
  columns: string[];
  rows: Record<string, unknown>[];
  searchQuery?: string;
  /** Enables view-only semantic type inference for string cells (e.g. CSV). */
  inferCellTypes?: boolean;
  /** Default page size inherited when the tab has no manual override. */
  defaultPageSize?: number;
  /** Default row number (#) visibility inherited when the tab has no manual override. */
  defaultShowRowNumbers?: boolean;
  onUpdateCell?: (rowIndex: number, column: string, newValue: string) => void;
  onRenameColumn?: (oldColumn: string, newColumn: string) => void;
  onMoveColumn?: (column: string, direction: "left" | "right") => void;
  onDeleteRow?: (rowIndex: number) => void;
  onDeleteColumn?: (column: string) => void;
  isReadOnly?: boolean;
}

export const DataTable: React.FC<DataTableProps> = ({
  tabId = "static-preview",
  columns,
  rows,
  searchQuery = "",
  inferCellTypes = false,
  defaultPageSize = 50,
  defaultShowRowNumbers = true,
  onUpdateCell,
  onRenameColumn,
  onDeleteRow,
  onDeleteColumn,
  onMoveColumn,
  isReadOnly = false,
}) => {
  const {
    sortState,
    handleSort,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    showRowNumbers,
    toggleRowNumbers,
    totalRows,
    unfilteredTotalRows,
    isFiltered,
    totalPages,
    isAllPages,
    paginatedRows,
  } = useDataTableState({
    tabId,
    columns,
    rows,
    searchQuery,
    defaultPageSize,
    defaultShowRowNumbers,
  });

  const numericColumns = useMemo(
    () => getNumericColumns(columns, rows, inferCellTypes),
    [columns, rows, inferCellTypes],
  );

  const [editingCell, setEditingCell] = useState<{
    rowIndex: number;
    col: string;
    value: string;
  } | null>(null);

  const [editingColumn, setEditingColumn] = useState<{
    oldName: string;
    value: string;
  } | null>(null);

  const [contextMenu, setContextMenu] =
    useState<DataTableContextMenuState | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const colInputRef = useRef<HTMLInputElement>(null);

  const colKey = editingColumn?.oldName ?? null;
  const prevColKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (colKey && colKey !== prevColKeyRef.current && colInputRef.current) {
      colInputRef.current.focus();
      colInputRef.current.select();
    }
    prevColKeyRef.current = colKey;
  }, [colKey]);

  useEffect(() => {
    if (!contextMenu) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (
        contextMenuRef.current &&
        !contextMenuRef.current.contains(e.target as Node)
      ) {
        setContextMenu(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setContextMenu(null);
      }
    };

    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [contextMenu]);

  const handleCommitCell = useCallback(() => {
    if (!editingCell) return;
    const { rowIndex, col, value } = editingCell;
    const originalVal = rows[rowIndex]?.[col];
    const originalStr =
      originalVal === null || originalVal === undefined
        ? ""
        : typeof originalVal === "object"
          ? JSON.stringify(originalVal)
          : String(originalVal);

    if (value !== originalStr) {
      onUpdateCell?.(rowIndex, col, value);
    }
    setEditingCell(null);
  }, [editingCell, rows, onUpdateCell]);

  const handleCommitColumn = useCallback(() => {
    if (!editingColumn) return;
    const { oldName, value } = editingColumn;
    const trimmed = value.trim();
    if (trimmed && trimmed !== oldName) {
      onRenameColumn?.(oldName, trimmed);
    }
    setEditingColumn(null);
  }, [editingColumn, onRenameColumn]);

  const handleRowContextMenu = (e: React.MouseEvent, rowIndex: number) => {
    if (isReadOnly || !onDeleteRow) return;
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: Math.min(e.clientX, window.innerWidth - 160),
      y: Math.min(e.clientY, window.innerHeight - 100),
      type: "row",
      targetRowIndex: rowIndex,
    });
  };

  const handleColContextMenu = (e: React.MouseEvent, column: string) => {
    if (isReadOnly || (!onRenameColumn && !onDeleteColumn && !onMoveColumn)) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: Math.min(e.clientX, window.innerWidth - 180),
      y: Math.min(e.clientY, window.innerHeight - 140),
      type: "column",
      targetColumn: column,
    });
  };

  return (
    <div className="flex flex-col h-full w-full bg-[var(--bg-preview)] select-text">
      <div className="flex-1 overflow-auto">
        {columns.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center text-[var(--text-muted)] select-none">
            <TableIcon className="w-10 h-10 stroke-[1.2] text-[var(--text-subtle)] mb-2" />
            <p className="text-xs font-medium text-[var(--text-main)]">
              No Table Columns Found
            </p>
          </div>
        ) : paginatedRows.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center text-[var(--text-muted)] select-none">
            <Search className="w-8 h-8 stroke-[1.5] text-[var(--text-subtle)] mb-2" />
            <p className="text-xs font-medium text-[var(--text-main)]">
              No Matching Rows Found
            </p>
            <p className="text-[0.6875rem] text-[var(--text-muted)] mt-1">
              Try adjusting your filter search query.
            </p>
          </div>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-20 bg-[var(--bg-surface)] shadow-xs select-none">
              <tr className="border-b border-[var(--border-color)]">
                {showRowNumbers && (
                  <th className="sticky left-0 z-30 w-12 px-3 py-2 text-[0.625rem] font-mono font-medium text-[var(--text-subtle)] bg-[var(--bg-surface)] text-center border-r border-[var(--border-subtle)]">
                    #
                  </th>
                )}
                {columns.map((col) => {
                  const isSorted = sortState.column === col;
                  const isRenaming = editingColumn?.oldName === col;
                  const isNumeric = numericColumns.has(col);

                  return (
                    <th
                      key={col}
                      onContextMenu={(e) => handleColContextMenu(e, col)}
                      className={`px-3 py-1.5 text-xs font-semibold text-[var(--text-main)] bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] hover:bg-[var(--bg-surface-elevated)] transition-colors whitespace-nowrap ${
                        isNumeric ? "text-right" : "text-left"
                      }`}
                    >
                      {isRenaming ? (
                        <input
                          ref={colInputRef}
                          type="text"
                          value={editingColumn.value}
                          onChange={(e) =>
                            setEditingColumn((prev) =>
                              prev ? { ...prev, value: e.target.value } : null,
                            )
                          }
                          onBlur={handleCommitColumn}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleCommitColumn();
                            if (e.key === "Escape") setEditingColumn(null);
                          }}
                          className="px-1.5 py-0.5 text-xs rounded bg-[var(--bg-app)] border border-[var(--accent)] text-[var(--text-main)] outline-none"
                        />
                      ) : (
                        <div
                          onDoubleClick={(e) => {
                            if (!isReadOnly && onRenameColumn) {
                              e.stopPropagation();
                              setEditingColumn({ oldName: col, value: col });
                            }
                          }}
                          className={`flex items-center gap-2 ${
                            isNumeric ? "justify-end" : "justify-between"
                          }`}
                          title={
                            isReadOnly ? undefined : "Double-click to rename"
                          }
                        >
                          <span className="truncate">{col}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSort(col);
                            }}
                            className="p-0.5 rounded text-[var(--text-subtle)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-app)] cursor-pointer transition-colors"
                            title={`Sort by ${col}`}
                          >
                            {isSorted ? (
                              sortState.direction === "asc" ? (
                                <ArrowUp className="w-3.5 h-3.5 text-[var(--accent)]" />
                              ) : (
                                <ArrowDown className="w-3.5 h-3.5 text-[var(--accent)]" />
                              )
                            ) : (
                              <ArrowUpDown className="w-3 h-3 opacity-40 hover:opacity-100" />
                            )}
                          </button>
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {paginatedRows.map(({ row, originalIndex }, idx) => {
                const displayRowNum = isAllPages
                  ? idx + 1
                  : (currentPage - 1) * pageSize + idx + 1;

                return (
                  <tr
                    key={originalIndex}
                    onContextMenu={(e) =>
                      handleRowContextMenu(e, originalIndex)
                    }
                    className="border-b border-[var(--border-subtle)] odd:bg-transparent even:bg-[var(--bg-surface-elevated)]/40 hover:bg-[var(--bg-surface-elevated)]/80 transition-colors"
                  >
                    {showRowNumbers && (
                      <td
                        onContextMenu={(e) =>
                          handleRowContextMenu(e, originalIndex)
                        }
                        className="sticky left-0 z-10 bg-[var(--bg-surface)] px-3 py-2 text-[0.625rem] font-mono tabular-nums text-[var(--text-subtle)] text-center border-r border-[var(--border-subtle)] select-none cursor-context-menu"
                        title="Right-click for options"
                      >
                        {displayRowNum}
                      </td>
                    )}
                    {columns.map((col) => {
                      const isEditing =
                        editingCell?.rowIndex === originalIndex &&
                        editingCell?.col === col;
                      const isNumeric = numericColumns.has(col);

                      return (
                        <td
                          key={col}
                          onDoubleClick={() => {
                            if (!isReadOnly && onUpdateCell) {
                              const val = row[col];
                              setEditingCell({
                                rowIndex: originalIndex,
                                col,
                                value:
                                  val === null || val === undefined
                                    ? ""
                                    : typeof val === "object"
                                      ? JSON.stringify(val)
                                      : String(val),
                              });
                            }
                          }}
                          className={`px-3 py-2 text-xs align-top border-r border-[var(--border-subtle)] ${
                            isNumeric ? "text-right" : "text-left"
                          }`}
                          title={
                            !isReadOnly && onUpdateCell
                              ? "Double-click to edit cell"
                              : undefined
                          }
                        >
                          <DataTableCell
                            value={row[col]}
                            searchQuery={searchQuery}
                            inferCellTypes={inferCellTypes}
                            isEditing={isEditing}
                            editValue={isEditing ? editingCell.value : ""}
                            onEditValueChange={(value) =>
                              setEditingCell((prev) =>
                                prev ? { ...prev, value } : null,
                              )
                            }
                            onCommitEdit={handleCommitCell}
                            onCancelEdit={() => setEditingCell(null)}
                            onToggleBoolean={
                              !isReadOnly && onUpdateCell
                                ? (nextValue) =>
                                    onUpdateCell(originalIndex, col, nextValue)
                                : undefined
                            }
                          />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {(totalRows > 0 || isFiltered) && (
        <DataTablePagination
          totalRows={totalRows}
          unfilteredTotalRows={unfilteredTotalRows}
          isFiltered={isFiltered}
          columnCount={columns.length}
          pageSize={pageSize}
          showRowNumbers={showRowNumbers}
          currentPage={currentPage}
          totalPages={totalPages}
          isAllPages={isAllPages}
          onChangePageSize={setPageSize}
          onToggleRowNumbers={toggleRowNumbers}
          onChangePage={setCurrentPage}
        />
      )}

      {contextMenu && (
        <DataTableContextMenu
          menuRef={contextMenuRef}
          contextMenu={contextMenu}
          columns={columns}
          onClose={() => setContextMenu(null)}
          onMoveColumn={onMoveColumn}
          onStartRenameColumn={
            onRenameColumn
              ? (col) => setEditingColumn({ oldName: col, value: col })
              : undefined
          }
          onDeleteColumn={onDeleteColumn}
          onDeleteRow={onDeleteRow}
        />
      )}
    </div>
  );
};
